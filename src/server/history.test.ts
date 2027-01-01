// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { DAY } from '#/lib/history'
import { fakeD1, migrated } from '#/test/d1'
import {
  getCityHistory,
  getMarket,
  getPlaceHours,
  getRegionHistory,
  getStationHistory,
  getToday,
  searchStations,
  takeSnapshot,
} from './history'
import type { DatabaseSync } from 'node:sqlite'
import type { Station } from '#/lib/stations'

const station = (id: string, regular: number): Station => ({
  id,
  name: id,
  brand: null,
  address: `1 rue ${id}, ${id}`,
  city: id,
  postalCode: '',
  region: 'Laval',
  lng: -73.6,
  lat: 45.5,
  prices: { regular, super: null, diesel: null },
})

/** 10 AM in Quebec. */
const START = Date.UTC(2026, 10, 16, 15) / 1000
const HOUR = 3600

let sqlite: DatabaseSync
let db: D1Database
const count = (table: string) =>
  sqlite.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.n
const save = (at: number, reading: boolean, ...stations: Array<Station>) =>
  takeSnapshot(db, { generatedAt: '', stations }, { at, reading })

beforeEach(() => {
  sqlite = migrated()
  db = fakeD1(sqlite)
})

describe('takeSnapshot', () => {
  it('saves the medians every hour, and only the prices that moved', async () => {
    await save(START, true, station('a', 150), station('b', 160))
    await save(START + HOUR, false, station('a', 152), station('b', 160))
    expect(count('price_changes')).toBe(3)
    expect(count('snapshots')).toBe(1)
    expect(count('region_stats')).toBe(4)
    expect(count('city_stats')).toBe(3)
    expect(
      sqlite.prepare('SELECT id, seen_at FROM stations ORDER BY id').all(),
    ).toMatchObject([
      { id: 'a', seen_at: START + HOUR },
      { id: 'b', seen_at: START },
    ])
  })

  it('counts the stations that raised or cut their price', async () => {
    await save(START, true, station('a', 150), station('b', 160))
    await save(START + HOUR, false, station('a', 152), station('b', 155))
    await save(START + 2 * HOUR, false, station('a', 153), station('b', 155))
    const { days } = await getRegionHistory(db, {
      fuel: 'regular',
      range: '1w',
    })
    expect(days).toMatchObject([{ raised: 2, cut: 1, low: 153.5, high: 155 }])
  })

  it('leaves outdated prices out of the medians', async () => {
    const inTown = (id: string, price: number) => ({
      ...station(id, price),
      city: 'town',
    })
    await save(START, true, inTown('a', 150), inTown('b', 100))
    await save(START + 8 * DAY, true, inTown('a', 152), inTown('b', 100))
    const input = { fuel: 'regular', range: '1w' } as const
    const points = [{ price: 125 }, { price: 152 }]
    expect(await getCityHistory(db, { city: 'town', ...input })).toMatchObject({
      points,
    })
    expect(
      await getRegionHistory(db, { region: 'Laval', ...input }),
    ).toMatchObject({ points })
  })

  it('gives every price at each check, up to the latest', async () => {
    await save(START, true, station('a', 150))
    await save(START + HOUR, false, station('a', 152))
    await save(START + 2 * HOUR, false, station('a', 149))
    await save(START + 3 * HOUR, false, station('a', 149))
    const points = [150, 152, 149, 149].map((price, i) => ({
      at: START + i * HOUR,
      price,
      reference: price,
    }))
    const input = { fuel: 'regular', range: '1w' } as const
    const history = await getStationHistory(db, { id: 'a', ...input })
    expect(history).toMatchObject({ last: START, points })
    // A city is only saved when it moves: its price holds in between.
    expect(await getCityHistory(db, { city: 'a', ...input })).toMatchObject({
      name: 'a',
      points,
    })
    expect(
      await getRegionHistory(db, { region: 'Laval', ...input }),
    ).toMatchObject({ points })
  })

  it('compares every region with the same hour before', async () => {
    for (let day = 0; day < 9; day++) {
      await save(START + day * DAY, true, station('a', 150 + day))
      await save(START + day * DAY + HOUR, false, station('a', 140 + day))
    }
    expect(await getMarket(db, { fuel: 'regular' })).toMatchObject({
      first: START,
      checkedAt: START + 8 * DAY + HOUR,
      regions: [
        { region: '', median: 148, day: 1, week: 7, month: null },
        { region: 'Laval', median: 148 },
      ],
    })
  })

  it('keeps one year, and the prices it opens on', async () => {
    await save(START, true, station('a', 150), station('gone', 150))
    await save(START + 10 * DAY, true, station('a', 151), station('b', 160))
    await save(START + 20 * DAY, true, station('a', 152), station('b', 160))
    await save(START + 380 * DAY, true, station('a', 153), station('b', 160))
    expect(
      sqlite
        .prepare(
          'SELECT station_id, (at - ?) / ? AS day FROM price_changes ORDER BY 1, 2',
        )
        .all(START, DAY),
    ).toMatchObject([
      { station_id: 'a', day: 10 },
      { station_id: 'a', day: 20 },
      { station_id: 'a', day: 380 },
      { station_id: 'b', day: 10 },
    ])
    expect(count('stations')).toBe(2)
    expect(count('snapshots')).toBe(2)
    expect(count('region_stats')).toBe(4)
    expect(count('city_stats')).toBe(4)
    expect(sqlite.prepare('SELECT * FROM history_meta').get()).toMatchObject({
      first_at: START + 20 * DAY,
      snapshots: 2,
    })
  })

  it('saves one of two checks made at once, and never an older one', async () => {
    await save(START, true, station('a', 150))
    // A reading asked for by hand while the hourly check runs.
    const runs = await Promise.allSettled([
      save(START + HOUR + 5, true, station('a', 152)),
      save(START + HOUR, false, station('a', 152)),
    ])
    expect(runs.map((r) => r.status)).toEqual(['fulfilled', 'rejected'])
    await expect(
      save(START + HOUR + 1, false, station('a', 153)),
    ).rejects.toThrow()

    expect(count('price_changes')).toBe(2)
    expect(
      sqlite.prepare('SELECT regular, seen_at FROM stations').all(),
    ).toMatchObject([{ regular: 152, seen_at: START + HOUR + 5 }])
    expect(
      sqlite.prepare('SELECT last_at, checked_at FROM history_meta').get(),
    ).toMatchObject({
      last_at: START + HOUR + 5,
      checked_at: START + HOUR + 5,
    })
    const { days } = await getRegionHistory(db, {
      fuel: 'regular',
      range: '1w',
    })
    expect(days).toMatchObject([{ raised: 1, checks: 2 }])

    await save(START + 2 * HOUR, false, station('a', 153))
    expect(count('price_changes')).toBe(3)
  })
})

describe('getToday', () => {
  it('opens on a town, a region or all of Quebec', async () => {
    expect(await getToday(db, { region: '' })).toBeNull()
    await save(START, true, station('a', 150), station('b', 160))
    await save(START + DAY, true, station('a', 152), station('b', 160))

    const town = await getToday(db, { city: 'a' })
    expect(town?.place).toEqual({ name: 'a', city: 'a' })
    expect(town?.fuels.regular).toMatchObject({ price: 152, day: 2 })
    expect(town?.fuels.diesel).toBeUndefined()

    const quebec = await getToday(db, { region: '' })
    expect(quebec?.fuels.regular?.price).toBe(156)
    expect(quebec?.hour).toBe(10)
  })

  it('calls a town by the last name it was given', async () => {
    const written = (city: string) => ({ ...station('a', 150), city })
    await save(START, true, written("Ayer'S Cliff"))
    await save(START + DAY, true, written("Ayer's Cliff"))
    const city = 'ayer-s-cliff'
    expect((await getToday(db, { city }))?.place.name).toBe("Ayer's Cliff")
    expect(
      await getCityHistory(db, { city, fuel: 'regular', range: '1w' }),
    ).toMatchObject({ name: "Ayer's Cliff" })
  })

  it('knows nothing of a town it never saw', async () => {
    await save(START, true, station('a', 150))
    expect(await getToday(db, { city: 'nowhere' })).toBeNull()
    expect(await getToday(db, { region: 'Nowhere' })).toBeNull()
  })
})

describe('getPlaceHours', () => {
  const fuel = 'regular'
  const prices = (...rows: Array<[hour: number, price: number | null]>) =>
    rows.map(([hour, price]) => ({ at: START + hour * HOUR, price }))

  it('compares stations, towns and regions over the same two days', async () => {
    const inTown = (id: string, city: string, price: number) => ({
      ...station(id, price),
      city,
    })
    // Two spellings of one town, and a station that never moves.
    const shops = (a: number, b: number) => [
      inTown('a', 'St-Jérôme', a),
      inTown('b', 'SAINT-JEROME', b),
      inTown('c', 'Ailleurs', 170),
    ]
    await save(START - 5 * DAY, true, ...shops(140, 160))
    await save(START - 2 * DAY, true, ...shops(150, 160))
    await save(START - HOUR, false, ...shops(152, 160))
    await save(START, true, ...shops(152, 158))

    // Forty-eight hours, the latest check's included.
    const from = START - 47 * HOUR
    const start = (START - from) / HOUR
    expect(await getPlaceHours(db, { fuel, city: 'saint-jerome' })).toEqual({
      kind: 'station',
      from,
      to: START,
      rows: [
        {
          id: 'a',
          name: 'a',
          street: '1 rue a',
          stale: false,
          prices: prices([-start, 150], [-1, 152]),
        },
        {
          id: 'b',
          name: 'b',
          street: '1 rue b',
          stale: false,
          prices: prices([-start, 160], [0, 158]),
        },
      ],
    })

    const towns = await getPlaceHours(db, { fuel, region: 'Laval' })
    expect(towns.kind).toBe('city')
    const byName = towns.rows.sort((a, b) => b.id.localeCompare(a.id))
    expect(byName).toEqual([
      {
        id: 'saint-jerome',
        name: 'St-Jérôme',
        stale: false,
        prices: prices([-start, 155], [-1, 156], [0, 155]),
      },
      {
        id: 'ailleurs',
        name: 'Ailleurs',
        stale: false,
        prices: prices([-start, 170]),
      },
    ])

    const quebec = await getPlaceHours(db, { fuel })
    expect(quebec.kind).toBe('region')
    expect(quebec.rows).toEqual([
      {
        id: 'Laval',
        name: 'Laval',
        stale: false,
        prices: prices([-1, 160], [0, 158]),
      },
    ])
  })

  it('marks outdated prices, and drops what is gone or not sold', async () => {
    const closed = { ...station('closed', 150), city: 'a' }
    const diesel = {
      ...station('diesel', 0),
      city: 'a',
      prices: { regular: null, super: null, diesel: 180 },
    }
    await save(START - 8 * DAY, true, station('a', 150), closed, diesel)
    await save(START, true, station('a', 150), diesel)
    const { rows } = await getPlaceHours(db, { fuel, city: 'a' })
    expect(rows).toMatchObject([{ id: 'a', stale: true }])
    const towns = await getPlaceHours(db, { fuel, region: 'Laval' })
    expect(towns.rows).toMatchObject([{ id: 'a', stale: true }])
  })

  it('has nothing before the first check, or of a place it never saw', async () => {
    expect((await getPlaceHours(db, { fuel })).rows).toEqual([])
    await save(START, true, station('a', 150))
    expect((await getPlaceHours(db, { fuel, city: 'x' })).rows).toEqual([])
    expect((await getPlaceHours(db, { fuel, region: 'X' })).rows).toEqual([])
  })
})

describe('searchStations', () => {
  const ids = async (query: string) =>
    (await searchStations(db, query)).map((s) => s.id)

  it('finds every word as it is written, whatever its length', async () => {
    const at = (id: string, address: string) => ({
      ...station(id, 150),
      address,
    })
    const long = 'x'.repeat(60)
    await save(
      START,
      true,
      at('a', '100% rue Émile_Zola, Laval'),
      at('b', `1000 rue Émile-Zola ${long}, Laval`),
    )
    expect(await ids('emile laval')).toEqual(['a', 'b'])
    expect(await ids('100%')).toEqual(['a'])
    expect(await ids('émile_')).toEqual(['a'])
    expect(await ids(`ZOLA ${long}`)).toEqual(['b'])
    expect(await ids(' ')).toEqual([])
  })
})
