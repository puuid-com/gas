// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { beforeEach, describe, expect, it } from 'vitest'
import { DAY } from '#/lib/history'
import { getStationHistory, takeSnapshot } from './history'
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
  it('saves only the prices that moved between readings', async () => {
    await save(START, true, station('a', 150), station('b', 160))
    await save(START + HOUR, false, station('a', 152), station('b', 160))
    expect(count('price_changes')).toBe(3)
    expect(count('snapshots')).toBe(1)
    expect(count('region_stats')).toBe(2)
    expect(count('city_stats')).toBe(2)
    expect(
      sqlite.prepare('SELECT id, seen_at FROM stations ORDER BY id').all(),
    ).toMatchObject([
      { id: 'a', seen_at: START + HOUR },
      { id: 'b', seen_at: START },
    ])
  })

  it("gives a station's every price, not only those at readings", async () => {
    await save(START, true, station('a', 150))
    await save(START + HOUR, false, station('a', 152))
    await save(START + 2 * HOUR, false, station('a', 149))
    await save(START + 3 * HOUR, false, station('a', 149))
    const history = await getStationHistory(db, {
      id: 'a',
      fuel: 'regular',
      range: '1w',
    })
    expect(history).toMatchObject({
      last: START,
      checkedAt: START + 3 * HOUR,
      changes: [
        { at: START, price: 150 },
        { at: START + HOUR, price: 152 },
        { at: START + 2 * HOUR, price: 149 },
      ],
      points: [{ at: START, price: 150, reference: 150 }],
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
