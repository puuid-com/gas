// @vitest-environment node
import { expect, it } from 'vitest'
import { DAY } from '#/lib/history'
import { evaluate } from './alerts'
import type { Preferences, AlertState } from './alerts'
import type { Station } from '#/lib/stations'

const start = Date.UTC(2026, 10, 10, 16) / 1000
const p: Preferences = {
  fuel: 'regular',
  french: false,
  sandbox: false,
  minimum: 3,
  interval: 6,
  quietStart: 21,
  quietEnd: 7,
  litres: 50,
  favorites: ['a'],
  areas: [['b', 'c', 'd', 'e', 'f']],
  drop: true,
  rising: true,
  weekly: true,
  target: 150,
  low: false,
  deal: false,
}
function check(
  prices: Array<number>,
  old: AlertState = {},
  changes: Partial<Preferences> = {},
  now = start,
) {
  const stations = new Map<string, Station>()
  prices.forEach((regular, i) => {
    const id = 'abcdef'[i]
    stations.set(id, {
      id,
      name: id,
      address: id,
      city: '',
      brand: null,
      postalCode: '',
      region: '',
      lat: 46,
      lng: -73,
      prices: { regular, super: null, diesel: null },
    })
  })
  return evaluate({ ...p, ...changes }, old, stations, now, () =>
    Promise.resolve(true),
  )
}
it('establishes a baseline, alerts only on crossings and respects cooldown and overnight quiet time', async () => {
  const first = await check([151])
  expect(first.notice).toBeUndefined()
  const second = await check([150], first.state)
  expect(second.notice?.title).toBe('Target reached')
  expect((await check([140], second.state)).notice).toBeUndefined()
  expect(
    (await check([140], second.state, {}, start + 12 * 3600)).notice,
  ).toBeUndefined()
  expect(
    (await check([150], second.state, {}, start + DAY)).notice,
  ).toBeUndefined()
})
it('detects a wave across checks and points to a cheaper holdout', async () => {
  const first = await check([140, 151, 151, 151, 151, 151])
  const second = await check([140, 151, 160, 160, 151, 151], first.state)
  const wave = await check(
    [140, 151, 160, 160, 160, 151],
    second.state,
    {},
    start + 600,
  )
  expect(wave.notice?.station).toBe('b')
  expect(wave.notice?.title).toContain('3 stations')
})
it('supports price cuts, monthly lows, weekly summaries, deals and missing stations', async () => {
  const first = await check([164, 160, 160, 160])
  expect((await check([159], first.state)).notice?.title).toContain('5.0')
  expect(
    (await check([159], first.state, { low: true })).notice?.title,
  ).toContain('30-day')
  expect(
    (await check([164], first.state, {}, start + 7 * DAY)).notice?.body,
  ).toContain('160.0')
  expect(
    (await check([164, 155, 160, 160], first.state, { deal: true })).notice
      ?.title,
  ).toContain('2.50')
  expect((await check([], first.state)).notice).toBeUndefined()
})

it('signs a short-lived provider request and handles a retired device', async () => {
  const { provider } = await import('./apns')
  const { vi } = await import('vitest')
  const key = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  )
  const pkcs8 = await crypto.subtle.exportKey('pkcs8', key.privateKey)
  const send = await provider(
    {
      APNS_KEY: btoa(String.fromCharCode(...new Uint8Array(pkcs8))),
      APNS_TEAM: 'team',
      APNS_KID: 'kid',
    },
    start,
  )
  const post = vi.fn(async (url: string, init: RequestInit) => {
    expect(url).toBe('https://api.sandbox.push.apple.com/3/device/device')
    expect(init.redirect).toBe('manual')
    const headers = new Headers(init.headers)
    const jwt = headers.get('authorization')?.slice(7).split('.') ?? []
    expect(jwt.length).toBe(3)
    expect(
      await crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        key.publicKey,
        Buffer.from(jwt[2], 'base64url'),
        new TextEncoder().encode(jwt.slice(0, 2).join('.')),
      ),
    ).toBe(true)
    expect(headers.get('apns-topic')).toBe('com.puuid.gas')
    return Response.json({ reason: 'Unregistered' }, { status: 410 })
  })
  vi.stubGlobal('fetch', post)
  try {
    expect(
      await send('device', true, { title: 'Gas', body: 'Test' }, 'regular'),
    ).toBe(false)
    post.mockResolvedValueOnce(new Response(null, { status: 307 }))
    await expect(
      send('device', true, { title: 'Gas', body: 'Test' }, 'regular'),
    ).rejects.toThrow('redirect')
    post.mockResolvedValueOnce(new Response(null, { status: 200 }))
    expect(
      await send('device', true, { title: 'Gas', body: 'Test' }, 'regular'),
    ).toBe(true)
  } finally {
    vi.unstubAllGlobals()
  }
})
