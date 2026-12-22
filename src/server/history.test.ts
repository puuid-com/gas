// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { DAY } from '#/lib/history'
import {
  getCityHistory,
  getMarket,
  getRegionHistory,
  getStationHistory,
  getToday,
  takeSnapshot,
} from './history'
import type { SQLInputValue } from 'node:sqlite'
import type { Station } from '#/lib/stations'

/** The parts of D1 the history uses, over an in-memory SQLite. */
function fakeD1(sqlite: DatabaseSync) {
  const prepare = (sql: string, params: Array<SQLInputValue> = []) => {
    const all = () => ({
      results: sqlite
        .prepare(sql)
        .all(
          Object.fromEntries(params.map((value, i) => [`?${i + 1}`, value])),
        ),
    })
    return {
      bind: (...values: Array<SQLInputValue>) => prepare(sql, values),
      all,
      first: () => all().results.at(0) ?? null,
    }
  }
  return {
    prepare: (sql: string) => prepare(sql),
    batch: (statements: Array<ReturnType<typeof prepare>>) =>
      statements.map((s) => s.all()),
  } as unknown as D1Database
}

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
  sqlite = new DatabaseSync(':memory:')
  for (const file of readdirSync('migrations').sort())
    sqlite.exec(readFileSync(`migrations/${file}`, 'utf8'))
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
