// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SOURCE_URL } from '#/lib/stations'
import { fakeD1, migrated } from '#/test/d1'
import { takeSnapshot } from './history'
import { monitor, subscribe } from './monitor.server'
import type { DatabaseSync } from 'node:sqlite'
import type { Preferences } from './alerts'

const NOW = Date.UTC(2026, 11, 28, 17) / 1000
const MINUTE = 60

const preferences: Preferences = {
  fuel: 'regular',
  french: false,
  sandbox: false,
  favorites: ['a'],
  areas: [],
  drop: true,
  target: 0,
  deal: false,
  rising: false,
  low: false,
  weekly: false,
  minimum: 3,
  interval: 1,
  quietStart: 0,
  quietEnd: 0,
  litres: 50,
}

let sqlite: DatabaseSync
let env: Parameters<typeof monitor>[0]
/** What Apple answers each notice, and the devices it was asked to reach. */
let apple: () => Response | Promise<Response>
let sent: Array<string>
let price: number
let now: number

const rows = () =>
  sqlite
    .prepare('SELECT owner, token, state, checked FROM price_alerts')
    .all() as Array<{ token: string; state: string; checked: number }>
const add = (owner: string, saved: unknown = preferences, checked = 0) =>
  sqlite
    .prepare('INSERT INTO price_alerts VALUES (?, ?, ?, ?, ?, ?)')
    .run(owner, `token-${owner}`, JSON.stringify(saved), '{}', NOW, checked)
const run = (at: number) => {
  now = at
  return monitor(env, at)
}

beforeEach(async () => {
  const { privateKey } = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  )
  const key = await crypto.subtle.exportKey('pkcs8', privateKey)
  sqlite = migrated()
  env = {
    DB: fakeD1(sqlite),
    ALERT_WRITES: { limit: () => Promise.resolve({ success: true }) },
    APNS_KEY: btoa(String.fromCharCode(...new Uint8Array(key))),
    APNS_TEAM: 'team',
    APNS_KID: 'kid',
  }
  await takeSnapshot(
    env.DB,
    { generatedAt: '', stations: [] },
    { at: NOW - 60 * MINUTE, reading: true },
  )
  apple = () => new Response(null)
  sent = []
  price = 150
  vi.stubGlobal('fetch', (url: string) => {
    if (url !== SOURCE_URL) {
      sent.push(url.split('/').at(-1)!)
      return Promise.resolve(apple())
    }
    return Promise.resolve(
      Response.json({
        metadata: { generated_at: new Date(now * 1000).toISOString() },
        features: [
          {
            geometry: { coordinates: [-73.6, 45.5] },
            properties: {
              Address: 'A',
              Prices: [{ GasType: 'Régulier', Price: `${price}¢` }],
            },
          },
        ],
      }),
    )
  })
})
afterEach(() => void vi.unstubAllGlobals())

it('saves a notice before sending it, so that a run that overlaps sends nothing', async () => {
  add('a')
  await run(NOW)
  price = 140
  apple = async () => {
    apple = () => new Response(null)
    await run(NOW + 10 * MINUTE)
    return new Response(null)
  }
  await run(NOW + 5 * MINUTE)
  expect(sent).toEqual(['token-a'])
  expect(JSON.parse(rows()[0].state)).toMatchObject({
    prices: { a: 140 },
    sent: NOW + 5 * MINUTE,
  })
})

it('writes nothing until a price moves', async () => {
  add('a')
  await run(NOW)
  await run(NOW + 5 * MINUTE)
  expect(rows()[0].checked).toBe(NOW)
  price = 152
  await run(NOW + 10 * MINUTE)
  expect(rows()[0].checked).toBe(NOW + 10 * MINUTE)
  expect(sent).toEqual([])
})

it('tries a notice Apple refused again on the next run', async () => {
  add('a')
  await run(NOW)
  const before = rows()[0].state
  price = 140
  apple = () => Response.json({ reason: 'Shutdown' }, { status: 503 })
  await expect(run(NOW + 5 * MINUTE)).rejects.toThrow('notifications: 1')
  expect(rows()[0].state).toBe(before)

  apple = () => new Response(null)
  await run(NOW + 10 * MINUTE)
  await run(NOW + 15 * MINUTE)
  expect(sent).toEqual(['token-a', 'token-a'])
})

it('removes a device Apple no longer knows', async () => {
  add('a')
  await run(NOW)
  price = 140
  apple = () => Response.json({ reason: 'Unregistered' }, { status: 410 })
  await run(NOW + 5 * MINUTE)
  expect(rows()).toEqual([])
})

it("checks everyone, even behind subscriptions it can't read", async () => {
  for (const n of [1, 2, 3, 4, 5, 6]) add(`unreadable-${n}`, {})
  for (const n of [1, 2, 3, 4, 5, 6, 7]) add(`z-${n}`, preferences, n)
  await expect(run(NOW)).rejects.toThrow('notifications: 6')
  expect(rows().filter((row) => row.checked === NOW)).toHaveLength(7)
})

it('leaves a token to the installation that registered it', async () => {
  const put = async (owner: string, token: string) => {
    const body = JSON.stringify({ token: token.repeat(64), preferences })
    const headers = {
      authorization: `Bearer ${owner.repeat(64)}`,
      'content-length': String(body.length),
    }
    const url = 'https://gas.puuid.com/api/price-alerts'
    const request = new Request(url, { method: 'PUT', headers, body })
    return (await subscribe(request, env)).status
  }
  expect(await put('a', '1')).toBe(204)
  expect(await put('a', '1')).toBe(204)
  expect(await put('b', '2')).toBe(204)
  expect(await put('c', '1')).toBe(409)
  expect(await put('a', '2')).toBe(409)
  expect(rows().map((row) => row.token[0])).toEqual(
    expect.arrayContaining(['1', '2']),
  )
  expect(await put('a', '3')).toBe(204)
  expect(rows()).toHaveLength(2)
})
