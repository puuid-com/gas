import { z } from 'zod'
import { DAY } from '#/lib/history'
import { fetchStations } from '#/lib/stations'
import { evaluate, preferences } from './alerts'
import { provider } from './apns'
import { getStaleStations } from './history'
import type { AlertState } from './alerts'
import type { AppleKeys } from './apns'

const subscription = z.object({
  token: z.string().regex(/^[a-f0-9]{64,512}$/),
  preferences,
})
function configured(env: AppleKeys) {
  return Boolean(env.APNS_KEY && env.APNS_TEAM && env.APNS_KID)
}
export async function subscribe(request: Request, env: Env & AppleKeys) {
  const reply = (status: number) =>
    new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })
  if (request.method === 'GET') return reply(configured(env) ? 204 : 503)
  if (!['PUT', 'DELETE'].includes(request.method)) return reply(405)
  const { success } = await env.ALERT_WRITES.limit({
    key: request.headers.get('cf-connecting-ip') ?? 'local',
  })
  if (!success) return reply(429)
  const auth = request.headers.get('authorization')
  if (!auth || !/^Bearer [a-f0-9]{64}$/.test(auth)) return reply(401)
  const hash = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(auth),
  )
  const owner = btoa(String.fromCharCode(...new Uint8Array(hash)))
  if (request.method === 'DELETE') {
    await env.DB.prepare('DELETE FROM price_alerts WHERE owner=?1')
      .bind(owner)
      .run()
    return reply(204)
  }
  if (!configured(env)) return reply(503)
  const length = Number(request.headers.get('content-length'))
  if (!length || length > 128000 || request.headers.has('content-encoding'))
    return reply(413)
  const input = subscription.safeParse(await request.json().catch(() => null))
  if (!input.success) return reply(400)
  // Only the installation that registered a token may change its subscription.
  const result = await env.DB.prepare(
    `INSERT INTO price_alerts(owner,token,preferences,updated)
    VALUES(?1,?2,?3,unixepoch())
    ON CONFLICT(owner) DO UPDATE SET token=excluded.token, updated=excluded.updated,
    state=CASE WHEN preferences=excluded.preferences THEN state ELSE '{}' END,
    preferences=excluded.preferences
    ON CONFLICT(token) DO NOTHING`,
  )
    .bind(owner, input.data.token, JSON.stringify(input.data.preferences))
    .run()
  return reply(result.meta.changes ? 204 : 409)
}

interface Device {
  owner: string
  token: string
  preferences: string
  state: string
  checked: number
  updated: number
}

export async function monitor(env: Env & AppleKeys, now: number) {
  if (!configured(env)) return
  const db = env.DB
  await db
    .prepare('DELETE FROM price_alerts WHERE updated < ?1')
    .bind(now - 90 * DAY)
    .run()
  const due = db
    .prepare(
      'SELECT * FROM price_alerts WHERE checked < ?1 ORDER BY checked LIMIT 5',
    )
    .bind(now)
  const batch = await due.all<Device>()
  if (!batch.results.length) return
  const [feed, stale, deliver] = await Promise.all([
    fetchStations(),
    getStaleStations(db),
    provider(env, now),
  ])
  const age = now - Date.parse(feed.generatedAt) / 1000
  if (!Number.isFinite(age) || age > 1800 || age < -300 || !stale.asOf)
    throw new Error('Missing or outdated prices')
  const stations = new Map(
    feed.stations
      .filter((s) => !Object.hasOwn(stale.changedAt, s.id))
      .map((s) => [s.id, s]),
  )
  let failures = 0
  async function checkDevice(device: Device) {
    const p = preferences.parse(JSON.parse(device.preferences))
    const previous: AlertState = JSON.parse(device.state)
    // Include the price already in force at the start of the window.
    const [{ state, notice }, claim] = await Promise.all([
      evaluate(p, previous, stations, now, async (id, price) => {
        const row = await db
          .prepare(
            `SELECT min(${p.fuel}) AS low FROM price_changes
          WHERE station_id=?1 AND at >= (SELECT max(at) FROM price_changes WHERE station_id=?1 AND at<=?2)`,
          )
          .bind(id, now - 30 * DAY)
          .first<{ low: number | null }>()
        return row?.low != null && price <= row.low
      }),
      db
        .prepare(
          'UPDATE price_alerts SET checked=?1 WHERE owner=?2 AND checked=?3 AND updated=?4 AND preferences=?5 AND token=?6',
        )
        .bind(
          now,
          device.owner,
          device.checked,
          device.updated,
          device.preferences,
          device.token,
        )
        .run(),
    ])
    if (!claim.meta.changes) return
    if (notice) {
      try {
        if (!(await deliver(device.token, p.sandbox, notice, p.fuel))) {
          await db
            .prepare('DELETE FROM price_alerts WHERE owner=?1 AND token=?2')
            .bind(device.owner, device.token)
            .run()
          return
        }
      } catch {
        failures++
        return
      }
    }
    const encoded = JSON.stringify(state)
    if (encoded !== device.state)
      await db
        .prepare(
          'UPDATE price_alerts SET state=?1 WHERE owner=?2 AND checked=?3 AND preferences=?4',
        )
        .bind(encoded, device.owner, now, device.preferences)
        .run()
  }
  async function checkPage(devices: Array<Device>): Promise<void> {
    await Promise.all(devices.map(checkDevice))
    if (devices.length === 5) {
      const next = await due.all<Device>()
      await checkPage(next.results)
    }
  }
  await checkPage(batch.results)
  if (failures) throw new Error('Failed price notifications: ' + failures)
}
