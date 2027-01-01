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
    WHERE NOT EXISTS (SELECT 1 FROM price_alerts other
      WHERE other.token=excluded.token AND other.owner<>excluded.owner)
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
  // Each page starts where the last one ended: a subscription that can't be
  // checked is met once per run, and doesn't keep the ones behind it waiting.
  const due = async (after?: Device) => {
    const { results } = await db
      .prepare(
        `SELECT * FROM price_alerts WHERE checked < ?1 AND (checked, owner) > (?2, ?3)
        ORDER BY checked, owner LIMIT 5`,
      )
      .bind(now, after?.checked ?? -1, after?.owner ?? '')
      .all<Device>()
    return results
  }
  const first = await due()
  if (!first.length) return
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
  let cause: unknown
  async function checkDevice(device: Device) {
    const p = preferences.parse(JSON.parse(device.preferences))
    const previous: AlertState = JSON.parse(device.state)
    const { state, notice } = await evaluate(
      p,
      previous,
      stations,
      now,
      // Include the price already in force at the start of the window.
      async (id, price) => {
        const row = await db
          .prepare(
            `SELECT min(${p.fuel}) AS low FROM price_changes
          WHERE station_id=?1 AND at >= (SELECT max(at) FROM price_changes WHERE station_id=?1 AND at<=?2)`,
          )
          .bind(id, now - 30 * DAY)
          .first<{ low: number | null }>()
        return row?.low != null && price <= row.low
      },
    )
    const encoded = JSON.stringify(state)
    // Most checks find nothing new, and saving each would use up the rows D1
    // lets the whole account write in a day.
    if (encoded === device.state) return
    // Saved before the notice goes out: the other way round, a failed save or a
    // run that overlaps would send it again.
    const claim = await db
      .prepare(
        'UPDATE price_alerts SET checked=?1, state=?2 WHERE owner=?3 AND checked=?4 AND updated=?5 AND preferences=?6 AND token=?7',
      )
      .bind(
        now,
        encoded,
        device.owner,
        device.checked,
        device.updated,
        device.preferences,
        device.token,
      )
      .run()
    if (!claim.meta.changes || !notice) return
    try {
      if (!(await deliver(device.token, p.sandbox, notice, p.fuel)))
        await db
          .prepare('DELETE FROM price_alerts WHERE owner=?1 AND token=?2')
          .bind(device.owner, device.token)
          .run()
    } catch {
      failures++
      // Compare with the same prices next time, to try this notice again.
      await db
        .prepare(
          'UPDATE price_alerts SET state=?1 WHERE owner=?2 AND checked=?3 AND state=?4',
        )
        .bind(device.state, device.owner, now, encoded)
        .run()
    }
  }
  async function checkPage(devices: Array<Device>): Promise<void> {
    const checks = await Promise.allSettled(devices.map(checkDevice))
    for (const check of checks) {
      if (check.status === 'fulfilled') continue
      failures++
      cause = check.reason
    }
    if (devices.length === 5) await checkPage(await due(devices[4]))
  }
  await checkPage(first)
  if (failures)
    throw new Error('Failed price notifications: ' + failures, { cause })
}
