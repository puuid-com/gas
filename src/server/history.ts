import {
  QUEBEC,
  STALE_DAYS,
  KEPT_DAYS,
  DAY,
  computeRegionStats,
  historyStart,
  rangeStart,
  samePrices,
  searchKey,
} from '#/lib/history'
import type {
  CityHistory,
  PriceChange,
  PriceHistory,
  PricePoint,
  Prices,
  Range,
  StaleStations,
  StationHistory,
  StationRecord,
  StationSummary,
} from '#/lib/history'
import { stationPoints, summarizeRegions } from '#/lib/price-patterns'
import { groupCities } from '#/lib/cities'
import { median } from '#/lib/pricing'
import { FUELS } from '#/lib/stations'
import type { Fuel, StationsData } from '#/lib/stations'

// D1 access for the price history. Takes the database as an argument so the
// Worker, its cron job and the snapshot script share it.

/** Rows per JSON-bound statement, well under D1's 2 MB value limit. */
const CHUNK = 500

function chunk<T>(items: ReadonlyArray<T>, size = CHUNK) {
  const chunks: Array<Array<T>> = []
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size))
  }
  return chunks
}

interface StationRow {
  id: string
  name: string
  brand: string | null
  address: string
  city: string
  region: string
  regular: number | null
  super: number | null
  diesel: number | null
  changed_at: number
  seen_at: number
}

const pricesOf = (row: Prices): Prices => ({
  regular: row.regular,
  super: row.super,
  diesel: row.diesel,
})

function toRecord(row: StationRow): StationRecord {
  return {
    id: row.id,
    name: row.name,
    brand: row.brand,
    address: row.address,
    city: row.city,
    region: row.region,
    prices: pricesOf(row),
    changedAt: row.changed_at,
    seenAt: row.seen_at,
  }
}

const UPSERT_STATIONS = `
INSERT INTO stations
  (id, name, brand, address, city, region, search, regular, super, diesel, changed_at, seen_at)
SELECT
  j.value ->> 'id', j.value ->> 'name', j.value ->> 'brand', j.value ->> 'address',
  j.value ->> 'city', j.value ->> 'region', j.value ->> 'search',
  j.value ->> 'regular', j.value ->> 'super', j.value ->> 'diesel',
  j.value ->> 'changedAt', ?2
FROM json_each(?1) AS j
WHERE true
ON CONFLICT (id) DO UPDATE SET
  name = excluded.name, brand = excluded.brand, address = excluded.address,
  city = excluded.city, region = excluded.region, search = excluded.search,
  regular = excluded.regular, super = excluded.super, diesel = excluded.diesel,
  changed_at = excluded.changed_at, seen_at = excluded.seen_at`

const INSERT_CHANGES = `
INSERT INTO price_changes (station_id, at, regular, super, diesel)
SELECT j.value ->> 'id', ?2, j.value ->> 'regular', j.value ->> 'super', j.value ->> 'diesel'
FROM json_each(?1) AS j`

const INSERT_STATS = `
INSERT INTO region_stats (fuel, region, at, count, min, median, mean, max, stale)
SELECT
  j.value ->> 'fuel', j.value ->> 'region', ?2, j.value ->> 'count', j.value ->> 'min',
  j.value ->> 'median', j.value ->> 'mean', j.value ->> 'max', j.value ->> 'stale'
FROM json_each(?1) AS j`

const UPDATE_META = `
INSERT INTO history_meta (id, first_at, last_at, snapshots, checked_at)
VALUES (1, ?1, ?1, 1, ?1)
ON CONFLICT (id) DO UPDATE SET
  first_at = min(first_at, excluded.first_at),
  last_at = max(last_at, excluded.last_at),
  snapshots = snapshots + 1,
  checked_at = max(checked_at, excluded.checked_at)`

/**
 * Deletes what is older than ?1. Each statement seeks by key instead of
 * scanning its table: D1's free plan limits the rows read per day.
 */
const PRUNE = [
  // The last price before the cutoff stays: it is the one the year opens on.
  `DELETE FROM price_changes WHERE (station_id, at) IN (
     SELECT p.station_id, p.at FROM stations s
     CROSS JOIN price_changes p ON p.station_id = s.id
     WHERE p.at < (
       SELECT max(q.at) FROM price_changes q
       WHERE q.station_id = s.id AND q.at <= ?1
     )
   )`,
  `DELETE FROM price_changes
   WHERE station_id IN (SELECT id FROM stations WHERE seen_at < ?1)`,
  'DELETE FROM stations WHERE seen_at < ?1',
  `DELETE FROM region_stats
   WHERE fuel IN ('regular', 'super', 'diesel') AND at < ?1`,
  // Cities have no table of their own: hop from one to the next by key.
  `WITH RECURSIVE cities (city) AS (
     SELECT min(city) FROM city_stats
     UNION ALL
     SELECT (SELECT min(n.city) FROM city_stats n WHERE n.city > cities.city)
     FROM cities WHERE cities.city IS NOT NULL
   )
   DELETE FROM city_stats WHERE (city, fuel, at) IN (
     SELECT c.city, c.fuel, c.at FROM cities
     CROSS JOIN city_stats c ON c.city = cities.city
     WHERE c.fuel IN ('regular', 'super', 'diesel') AND c.at < ?1
   )`,
  'DELETE FROM snapshots WHERE at < ?1',
  `UPDATE history_meta SET
     first_at = (SELECT min(at) FROM snapshots),
     snapshots = (SELECT count(*) FROM snapshots)
   WHERE first_at < ?1`,
]

/**
 * Record the feed as it is now, as one transaction: the current prices and a
 * change row for each station whose prices moved since the last check. A
 * reading (10 AM and 10 PM) also marks every station as seen, saves the price
 * spread per region and city, and deletes what is more than a year old.
 */
export async function takeSnapshot(
  db: D1Database,
  data: StationsData,
  { at, reading }: { at: number; reading: boolean },
) {
  const { results: previous } = await db
    .prepare('SELECT id, regular, super, diesel, changed_at FROM stations')
    .all<Prices & { id: string; changed_at: number }>()
  const byId = new Map(previous.map((row) => [row.id, row]))

  const entries = data.stations.map((station) => {
    const before = byId.get(station.id)
    const changed = !before || !samePrices(pricesOf(before), station.prices)
    return { station, changed, changedAt: changed ? at : before.changed_at }
  })

  // Writing a station costs two of D1's 100,000 free rows a day: between
  // readings, only those that moved are worth it.
  const saved = reading ? entries : entries.filter((e) => e.changed)
  const rows = saved.map(({ station: s, changedAt }) => ({
    id: s.id,
    name: s.name,
    brand: s.brand,
    address: s.address,
    city: s.city,
    region: s.region,
    search: searchKey(`${s.brand ?? ''} ${s.name} ${s.address}`),
    ...s.prices,
    changedAt,
  }))
  const changes = entries
    .filter((e) => e.changed)
    .map(({ station: s }) => ({ id: s.id, ...s.prices }))

  const priceWrites = [
    ...chunk(rows).map((c) =>
      db.prepare(UPSERT_STATIONS).bind(JSON.stringify(c), at),
    ),
    ...chunk(changes).map((c) =>
      db.prepare(INSERT_CHANGES).bind(JSON.stringify(c), at),
    ),
  ]
  const result = {
    at,
    reading,
    stations: entries.length,
    changed: changes.length,
  }
  if (!reading) {
    await db.batch([
      ...priceWrites,
      db.prepare('UPDATE history_meta SET checked_at = ?1').bind(at),
    ])
    return result
  }

  const cityStats = []
  for (const city of groupCities(data.stations).values()) {
    for (const fuel of FUELS) {
      const prices = city.stations
        .map((s) => s.prices[fuel])
        .filter((p): p is number => p != null)
        .sort((a, b) => a - b)
      if (prices.length)
        cityStats.push({
          city: city.id,
          name: city.name,
          fuel,
          median: median(prices),
          min: prices[0],
          max: prices[prices.length - 1],
        })
    }
  }

  await db.batch([
    db
      .prepare(
        'INSERT INTO snapshots (at, generated_at, station_count) VALUES (?1, ?2, ?3)',
      )
      .bind(at, data.generatedAt, data.stations.length),
    ...priceWrites,
    db
      .prepare(INSERT_STATS)
      .bind(JSON.stringify(computeRegionStats(entries, at)), at),
    ...chunk(cityStats).map((c) =>
      db
        .prepare(
          `INSERT INTO city_stats (city, name, fuel, at, median, min, max)
       SELECT value ->> 'city', value ->> 'name', value ->> 'fuel', ?2,
         value ->> 'median', value ->> 'min', value ->> 'max' FROM json_each(?1)`,
        )
        .bind(JSON.stringify(c), at),
    ),
    db.prepare(UPDATE_META).bind(at),
    ...PRUNE.map((sql) => db.prepare(sql).bind(at - KEPT_DAYS * DAY)),
  ])
  return result
}

/** Reading count, first/latest times and last check: one row. */
async function snapshotRange(db: D1Database) {
  const row = await db
    .prepare(
      'SELECT first_at, last_at, snapshots, checked_at FROM history_meta WHERE id = 1',
    )
    .first<{
      first_at: number
      last_at: number
      snapshots: number
      checked_at: number | null
    }>()
  return {
    first: row?.first_at ?? null,
    last: row?.last_at ?? null,
    checked: row?.checked_at ?? null,
    count: row?.snapshots ?? 0,
  }
}

/** Median over time for a region (or Quebec), plus every region now. */
export async function getPriceHistory(
  db: D1Database,
  { fuel, region, range }: { fuel: Fuel; region?: string; range: Range },
): Promise<PriceHistory> {
  const span = await snapshotRange(db)
  if (span.last == null) {
    return { first: null, last: null, snapshots: 0, points: [], regions: [] }
  }

  const [points, regions] = await db.batch([
    // Naming the region keeps SQLite on the (fuel, region, at) key, reading
    // only that region's rows; Quebec's is one key lookup beside each.
    db
      .prepare(
        `SELECT r.at, r.median AS price, q.median AS reference
         FROM region_stats r LEFT JOIN region_stats q
         ON r.region != '' AND q.fuel = r.fuel AND q.region = '' AND q.at = r.at
         WHERE r.fuel = ?1 AND r.region = ?2 AND r.at >= ?3 ORDER BY r.at`,
      )
      .bind(fuel, region ?? QUEBEC, historyStart(range, span.last)),
    // Every region at the range's first and last three snapshots (through
    // region_stats_at): enough for both times of day, even if one was missed.
    db
      .prepare(
        `SELECT region, at, count, median FROM region_stats
         WHERE fuel = ?1 AND at IN (
           SELECT at FROM (SELECT at FROM snapshots WHERE at >= ?2 ORDER BY at LIMIT 3)
           UNION
           SELECT at FROM (SELECT at FROM snapshots ORDER BY at DESC LIMIT 3)
         )`,
      )
      .bind(fuel, rangeStart(range, span.last)),
  ])

  return {
    first: span.first,
    last: span.last,
    snapshots: span.count,
    points: points.results as Array<PricePoint>,
    regions: summarizeRegions(
      regions.results as Parameters<typeof summarizeRegions>[0],
      span.last,
    ),
  }
}

/** A city's median over time beside Quebec's; null if it was never saved. */
export async function getCityHistory(
  db: D1Database,
  { city, fuel, range }: { city: string; fuel: Fuel; range: Range },
): Promise<CityHistory | null> {
  const { last } = await snapshotRange(db)
  if (last == null) return null
  const [name, points] = await db.batch([
    db
      .prepare('SELECT name FROM city_stats WHERE city = ?1 LIMIT 1')
      .bind(city),
    db
      .prepare(
        `SELECT c.at, c.median AS price, q.median AS reference
         FROM city_stats c LEFT JOIN region_stats q
         ON q.region = '' AND q.fuel = c.fuel AND q.at = c.at
         WHERE c.city = ?1 AND c.fuel = ?2 AND c.at >= ?3 ORDER BY c.at`,
      )
      .bind(city, fuel, historyStart(range, last)),
  ])
  const row = (name.results as Array<{ name: string }>).at(0)
  return row
    ? { name: row.name, points: points.results as Array<PricePoint> }
    : null
}

/** A station's current prices and how long snapshots go back: two rows. */
export async function getStation(
  db: D1Database,
  id: string,
): Promise<StationSummary | null> {
  const [row, span] = await Promise.all([
    db
      .prepare('SELECT * FROM stations WHERE id = ?1')
      .bind(id)
      .first<StationRow>(),
    snapshotRange(db),
  ])
  if (!row) return null
  return {
    station: toRecord(row),
    first: span.first ?? row.changed_at,
    last: span.last ?? row.seen_at,
    checkedAt: span.checked ?? row.seen_at,
  }
}

/**
 * Every price a station posted for one fuel, and its price at each reading
 * with its regional median alongside. Reads only its changes since the start, the one before it, and
 * the region's medians, each by key.
 */
export async function getStationHistory(
  db: D1Database,
  { id, fuel, range }: { id: string; fuel: Fuel; range: Range },
): Promise<StationHistory | null> {
  const summary = await getStation(db, id)
  if (!summary) return null
  const since = historyStart(range, summary.last)

  const [before, changes, medians] = await db.batch([
    db
      .prepare(
        `SELECT at, ${fuel} AS price FROM price_changes
         WHERE station_id = ?1 AND at < ?2 ORDER BY at DESC LIMIT 1`,
      )
      .bind(id, since),
    db
      .prepare(
        `SELECT at, ${fuel} AS price FROM price_changes
         WHERE station_id = ?1 AND at >= ?2 ORDER BY at`,
      )
      .bind(id, since),
    db
      .prepare(
        `SELECT at, median FROM region_stats
         WHERE fuel = ?1 AND region = ?2 AND at >= ?3 ORDER BY at`,
      )
      .bind(fuel, summary.station.region, since),
  ])

  const prices = [...before.results, ...changes.results] as Array<PriceChange>
  return {
    ...summary,
    changes: prices,
    points: stationPoints(
      prices,
      medians.results as Parameters<typeof stationPoints>[1],
      summary.station.seenAt,
    ),
  }
}

/** Stations still in the feed whose prices haven't changed in STALE_DAYS. */
export async function getStaleStations(db: D1Database): Promise<StaleStations> {
  const { last } = await snapshotRange(db)
  if (last == null) return { asOf: null, changedAt: {} }
  const { results } = await db
    .prepare(
      'SELECT id, changed_at FROM stations WHERE seen_at = ?1 AND changed_at <= ?2',
    )
    .bind(last, last - STALE_DAYS * DAY)
    .all<{ id: string; changed_at: number }>()
  return {
    asOf: last,
    changedAt: Object.fromEntries(results.map((r) => [r.id, r.changed_at])),
  }
}

/** Stale stations with their details, longest unchanged first. */
export async function listStaleStations(
  db: D1Database,
  { region, limit = 50 }: { region?: string; limit?: number },
) {
  const { last } = await snapshotRange(db)
  if (last == null) return { total: 0, stations: [] as Array<StationRecord> }
  const where = `seen_at = ?1 AND changed_at <= ?2 ${region ? 'AND region = ?3' : ''}`
  const params = [last, last - STALE_DAYS * DAY, ...(region ? [region] : [])]
  const [count, rows] = await db.batch<StationRow & { n: number }>([
    db
      .prepare(`SELECT count(*) AS n FROM stations WHERE ${where}`)
      .bind(...params),
    db
      .prepare(
        `SELECT * FROM stations WHERE ${where} ORDER BY changed_at, id LIMIT ${Math.floor(limit)}`,
      )
      .bind(...params),
  ])
  return {
    total: count.results[0]?.n ?? 0,
    stations: rows.results.map(toRecord),
  }
}

/** Stations whose name, brand or address contain every word of the query. */
export async function searchStations(db: D1Database, query: string) {
  const words = searchKey(query).split(/\s+/).filter(Boolean).slice(0, 5)
  if (!words.length) return []
  const like = (s: string) => `%${s.replace(/[\\%_]/g, '\\$&')}%`
  const { results } = await db
    .prepare(
      `SELECT * FROM stations
       WHERE ${words.map((_, i) => `search LIKE ?${i + 1} ESCAPE '\\'`).join(' AND ')}
       ORDER BY seen_at DESC, name LIMIT 20`,
    )
    .bind(...words.map(like))
    .all<StationRow>()
  return results.map(toRecord)
}
