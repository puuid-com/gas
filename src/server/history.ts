import {
  QUEBEC,
  STALE_DAYS,
  KEPT_DAYS,
  PLACE_HOURS,
  DAY,
  computeRegionStats,
  PATTERN_DAYS,
  historyStart,
  isStale,
  samePrices,
  searchKey,
  withoutStale,
} from '#/lib/history'
import type {
  CityHistory,
  HourRow,
  Market,
  PlaceHistory,
  PlaceHours,
  PriceChange,
  PricePoint,
  Prices,
  Range,
  StaleStations,
  StationHistory,
  StationRecord,
  StationSummary,
} from '#/lib/history'
import {
  clock,
  dailyPrices,
  hourlyMoves,
  pointsAt,
  summarizeRegions,
} from '#/lib/price-patterns'
import { fuelToday } from '#/lib/today'
import type { PlaceRef, Today } from '#/lib/today'
import { cityIds, groupCities } from '#/lib/cities'
import { median } from '#/lib/pricing'
import { FUELS } from '#/lib/stations'
import type { Fuel, StationsData } from '#/lib/stations'

// D1 access for the price history. Takes the database as an argument so the
// Worker, its cron job and the snapshot script share it.

/** Rows per JSON-bound statement, well under D1's 2 MB value limit. */
const CHUNK = 500
const HOUR = 3600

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
INSERT INTO region_stats
  (fuel, region, at, count, min, median, mean, max, stale, raised, cut)
SELECT
  j.value ->> 'fuel', j.value ->> 'region', ?2, j.value ->> 'count', j.value ->> 'min',
  j.value ->> 'median', j.value ->> 'mean', j.value ->> 'max', j.value ->> 'stale',
  j.value ->> 'raised', j.value ->> 'cut'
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
 * Fails, and every write of its check with it, when another check was saved
 * since this one read the prices (?1), or when this one (?2) is the older: the
 * same moves would count twice, and stations would look gone from the feed.
 * Only the row with the id 1 is allowed.
 */
const STOP_IF_OVERTAKEN = `
INSERT INTO history_meta (id, first_at, last_at, snapshots)
SELECT 0, 0, 0, 0 FROM history_meta WHERE checked_at IS NOT ?1 OR checked_at >= ?2`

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
 * Record the feed as it is now, as one transaction: the current prices, a
 * change row for each station whose prices moved since the last check, and
 * every region's medians. A reading (10 AM and 10 PM) also marks every station
 * as seen, saves every city, and deletes what is more than a year old.
 */
export async function takeSnapshot(
  db: D1Database,
  data: StationsData,
  { at, reading }: { at: number; reading: boolean },
) {
  const [stations, meta] = await db.batch([
    db.prepare('SELECT id, regular, super, diesel, changed_at FROM stations'),
    db.prepare('SELECT checked_at FROM history_meta'),
  ])
  const previous = stations.results as Array<
    Prices & { id: string; changed_at: number }
  >
  const checks = meta.results as Array<{ checked_at: number | null }>
  const byId = new Map(previous.map((row) => [row.id, row]))

  const entries = data.stations.map((station) => {
    const row = byId.get(station.id)
    const before = row ? pricesOf(row) : null
    const changed = !row || !before || !samePrices(before, station.prices)
    return {
      station,
      before,
      changed,
      changedAt: changed ? at : row.changed_at,
    }
  })
  const moved = entries.filter((e) => e.changed)
  const movedIds = new Set(moved.map((e) => e.station.id))
  const staleIds = new Set(
    entries.filter((e) => isStale(e.changedAt, at)).map((e) => e.station.id),
  )

  // Writing a station costs two of D1's 100,000 free rows a day: between
  // readings, only those that moved are worth it.
  const rows = (reading ? entries : moved).map(({ station: s, changedAt }) => ({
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
  const changes = moved.map(({ station: s }) => ({ id: s.id, ...s.prices }))

  const cityStats = []
  for (const city of groupCities(data.stations).values()) {
    // Likewise, a city's median holds until one of its stations moves.
    if (!reading && !city.stations.some((s) => movedIds.has(s.id))) continue
    for (const fuel of FUELS) {
      const sellers = city.stations.filter((s) => s.prices[fuel] != null)
      const prices = withoutStale(sellers, (s) => staleIds.has(s.id))
        .map((s) => s.prices[fuel]!)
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
    db.prepare(STOP_IF_OVERTAKEN).bind(checks.at(0)?.checked_at ?? null, at),
    ...chunk(rows).map((c) =>
      db.prepare(UPSERT_STATIONS).bind(JSON.stringify(c), at),
    ),
    ...chunk(changes).map((c) =>
      db.prepare(INSERT_CHANGES).bind(JSON.stringify(c), at),
    ),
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
    ...(reading
      ? [
          db
            .prepare(
              'INSERT INTO snapshots (at, generated_at, station_count) VALUES (?1, ?2, ?3)',
            )
            .bind(at, data.generatedAt, data.stations.length),
          db.prepare(UPDATE_META).bind(at),
          ...PRUNE.map((sql) => db.prepare(sql).bind(at - KEPT_DAYS * DAY)),
        ]
      : [db.prepare('UPDATE history_meta SET checked_at = ?1').bind(at)]),
  ])
  return { at, reading, stations: entries.length, changed: changes.length }
}

/** The first and latest readings and the last check: one row. */
async function snapshotRange(db: D1Database) {
  const row = await db
    .prepare(
      'SELECT first_at, last_at, checked_at FROM history_meta WHERE id = 1',
    )
    .first<{ first_at: number; last_at: number; checked_at: number | null }>()
  return row
    ? {
        first: row.first_at,
        last: row.last_at,
        checked: row.checked_at ?? row.last_at,
      }
    : null
}

/** Days for the whole range, and each check for as long as pages use them. */
function placeHistory(
  points: ReadonlyArray<PricePoint & { raised?: number; cut?: number }>,
  checked: number,
): PlaceHistory {
  return {
    days: dailyPrices(points),
    points: points
      .filter((p) => p.at >= checked - PATTERN_DAYS * DAY)
      .map(({ at, price, reference }) => ({ at, price, reference })),
  }
}

/** Every region's median now, its moves, and its past month. */
export async function getMarket(
  db: D1Database,
  { fuel }: { fuel: Fuel },
): Promise<Market> {
  const span = await snapshotRange(db)
  if (!span) return { first: null, checkedAt: null, regions: [] }
  // Two readings a day are enough for the trend. Hourly checks are only read
  // around the moments the latest one is compared with. Looking the times up
  // first keeps this to one key range per time (region_stats_at).
  const { results } = await db
    .prepare(
      `SELECT region, at, count, median FROM region_stats
       WHERE fuel = ?1 AND at IN (
         SELECT at FROM snapshots WHERE at >= ?2 - 30.5 * ${DAY}
         UNION
         SELECT at FROM region_stats, (
           SELECT 0 AS days UNION ALL SELECT 1 UNION ALL SELECT 7 UNION ALL SELECT 30
         ) WHERE fuel = ?1 AND region = ''
           AND at BETWEEN ?2 - days * ${DAY} - 1800 AND ?2 - days * ${DAY} + 1800
       )`,
    )
    .bind(fuel, span.checked)
    .all<Parameters<typeof summarizeRegions>[0][number]>()
  return {
    first: span.first,
    checkedAt: span.checked,
    regions: summarizeRegions(results, span.checked),
  }
}

/** Prices this far back say whether today's is low or high. */
const TODAY_DAYS = 31

/**
 * A place's price today for every fuel, for the front page; null before the
 * first check, or for a city that was never saved.
 */
export async function getToday(
  db: D1Database,
  place: PlaceRef,
): Promise<Today | null> {
  const span = await snapshotRange(db)
  if (!span) return null
  const since = span.checked - TODAY_DAYS * DAY
  const { hour } = clock(span.checked)

  if ('region' in place) {
    const { region } = place
    const medians = await db.batch<PriceChange>(
      FUELS.map((fuel) =>
        db
          .prepare(
            `SELECT at, median AS price FROM region_stats
             WHERE fuel = ?1 AND region = ?2 AND at >= ?3 ORDER BY at`,
          )
          .bind(fuel, region, since),
      ),
    )
    const fuels: Today['fuels'] = {}
    FUELS.forEach((fuel, i) => {
      fuels[fuel] = fuelToday(
        medians[i].results.flatMap(({ at, price }) =>
          price == null ? [] : [{ at, price, reference: null }],
        ),
      )
    })
    return Object.values(fuels).some(Boolean)
      ? { place: { name: region, region }, hour, fuels }
      : null
  }

  const [name, checks, ...changes] = await db.batch([
    cityName(db, place.city),
    // A city's median is saved when it moves, but Quebec's at every check.
    mediansSince(db, 'regular', QUEBEC, since),
    ...FUELS.map((fuel) =>
      db
        .prepare(
          `SELECT at, median AS price FROM city_stats
           WHERE city = ?1 AND fuel = ?2 AND at >= ?3 ORDER BY at`,
        )
        .bind(place.city, fuel, since),
    ),
  ])
  const row = (name.results as Array<{ name: string }>).at(0)
  if (!row) return null
  const fuels: Today['fuels'] = {}
  FUELS.forEach((fuel, i) => {
    const prices = changes[i].results as Array<PriceChange>
    const latest = prices.at(-1)?.at ?? 0
    fuels[fuel] = fuelToday(
      pointsAt(
        prices,
        checks.results as Array<{ at: number; median: number }>,
        latest < span.last ? latest : span.checked,
      ),
    )
  })
  return { place: { name: row.name, city: place.city }, hour, fuels }
}

/** A region's median over time beside Quebec's, or Quebec's own. */
export async function getRegionHistory(
  db: D1Database,
  { fuel, region, range }: { fuel: Fuel; region?: string; range: Range },
): Promise<PlaceHistory> {
  const span = await snapshotRange(db)
  if (!span) return { points: [], days: [] }
  // Naming the region keeps SQLite on the (fuel, region, at) key, reading
  // only that region's rows; Quebec's is one key lookup beside each.
  const { results } = await db
    .prepare(
      `SELECT r.at, r.median AS price, q.median AS reference, r.raised, r.cut
       FROM region_stats r LEFT JOIN region_stats q
       ON r.region != '' AND q.fuel = r.fuel AND q.region = '' AND q.at = r.at
       WHERE r.fuel = ?1 AND r.region = ?2 AND r.at >= ?3 ORDER BY r.at`,
    )
    .bind(fuel, region ?? QUEBEC, historyStart(range, span.checked))
    .all<PricePoint & { raised: number; cut: number }>()
  return placeHistory(results, span.checked)
}

/** A region's medians since a time, in order: Quebec's is the region ''. */
const mediansSince = (db: D1Database, fuel: Fuel, region: string, at: number) =>
  db
    .prepare(
      `SELECT at, median FROM region_stats
       WHERE fuel = ?1 AND region = ?2 AND at >= ?3 ORDER BY at`,
    )
    .bind(fuel, region, at)

/** What a city was called when it was last saved: one row, off the key. */
const cityName = (db: D1Database, city: string) =>
  db
    .prepare(
      `SELECT name FROM city_stats WHERE city = ?1
       ORDER BY fuel DESC, at DESC LIMIT 1`,
    )
    .bind(city)

/** A city's median over time beside Quebec's; null if it was never saved. */
export async function getCityHistory(
  db: D1Database,
  { city, fuel, range }: { city: string; fuel: Fuel; range: Range },
): Promise<CityHistory | null> {
  const span = await snapshotRange(db)
  if (!span) return null
  const since = historyStart(range, span.checked)
  const [name, changes, medians] = await db.batch([
    cityName(db, city),
    db
      .prepare(
        `SELECT at, median AS price FROM city_stats
         WHERE city = ?1 AND fuel = ?2 AND at >= ?3 ORDER BY at`,
      )
      .bind(city, fuel, since),
    mediansSince(db, fuel, QUEBEC, since),
  ])
  const row = (name.results as Array<{ name: string }>).at(0)
  if (!row) return null
  const prices = changes.results as Array<PriceChange>
  const latest = prices.at(-1)?.at ?? 0
  const points = pointsAt(
    prices,
    medians.results as Array<{ at: number; median: number }>,
    // Every reading saves every city: one missing from the last is gone.
    latest < span.last ? latest : span.checked,
  )
  return { name: row.name, ...placeHistory(points, span.checked) }
}

type PlacedChange = PriceChange & { id: string }

/** The changes of many places at once, by place. */
function byPlace(rows: ReadonlyArray<PlacedChange>) {
  const places = new Map<string, Array<PriceChange>>()
  for (const { id, at, price } of rows) {
    const changes = places.get(id)
    if (changes) changes.push({ at, price })
    else places.set(id, [{ at, price }])
  }
  return places
}

/**
 * What each part of a place charged over the past PLACE_HOURS: Quebec's
 * regions, a region's towns or a town's stations. Every history is read by
 * key, from the last change before the start.
 */
export async function getPlaceHours(
  db: D1Database,
  { fuel, region, city }: { fuel: Fuel; region?: string; city?: string },
): Promise<PlaceHours> {
  const kind = city ? 'station' : region ? 'city' : 'region'
  const span = await snapshotRange(db)
  if (!span) return { kind, from: 0, to: 0, rows: [] }
  const to = Math.floor(span.checked / HOUR) * HOUR
  const from = to - (PLACE_HOURS - 1) * HOUR
  const row = (
    place: Omit<HourRow, 'prices'>,
    changes: ReadonlyArray<PriceChange> = [],
  ): Array<HourRow> => {
    const prices = hourlyMoves(changes, from)
    // One that doesn't sell this fuel any more has nothing to compare.
    return prices.at(-1)?.price == null ? [] : [{ ...place, prices }]
  }

  if (kind === 'region') {
    const { results } = await db
      .prepare(
        `SELECT region AS id, at, median AS price FROM region_stats
         WHERE fuel = ?1 AND at >= ?2 AND region != '' ORDER BY at`,
      )
      .bind(fuel, from)
      .all<PlacedChange>()
    return {
      kind,
      from,
      to,
      rows: [...byPlace(results)].flatMap(([id, changes]) =>
        row({ id, name: id, stale: false }, changes),
      ),
    }
  }

  // The feed spells towns several ways, so they are told apart here.
  const { results: all } = await db
    .prepare(
      `SELECT id, name, brand, address, city, region, changed_at
       FROM stations WHERE seen_at >= ?1 AND ${fuel} IS NOT NULL`,
    )
    .bind(span.last)
    .all<
      Pick<
        StationRow,
        'id' | 'name' | 'brand' | 'address' | 'city' | 'region'
      > & {
        changed_at: number
      }
    >()

  if (city) {
    const stations = all.filter((s) => cityIds(s).some((id) => id === city))
    const { results } = await db
      .prepare(
        `SELECT p.station_id AS id, p.at, p.${fuel} AS price
         FROM json_each(?1) s CROSS JOIN price_changes p
         ON p.station_id = s.value AND p.at >= coalesce((
           SELECT max(q.at) FROM price_changes q
           WHERE q.station_id = s.value AND q.at <= ?2
         ), 0) ORDER BY p.at`,
      )
      .bind(JSON.stringify(stations.map((s) => s.id)), from)
      .all<PlacedChange>()
    const changes = byPlace(results)
    return {
      kind,
      from,
      to,
      rows: stations.flatMap((s) =>
        row(
          {
            id: s.id,
            name: s.brand ?? s.name,
            street: s.address.split(',')[0].trim(),
            stale: isStale(s.changed_at, span.checked),
          },
          changes.get(s.id),
        ),
      ),
    }
  }

  // Whether every station of a town is stale, under each id it can have.
  const towns = new Map<string, boolean>()
  for (const s of all) {
    if (s.region !== region) continue
    const stale = isStale(s.changed_at, span.checked)
    for (const id of cityIds(s)) towns.set(id, stale && (towns.get(id) ?? true))
  }
  const { results } = await db
    .prepare(
      `SELECT c.city AS id, c.name, c.at, c.median AS price
       FROM json_each(?1) t CROSS JOIN city_stats c
       ON c.city = t.value AND c.fuel = ?2 AND c.at >= coalesce((
         SELECT max(q.at) FROM city_stats q
         WHERE q.city = t.value AND q.fuel = ?2 AND q.at <= ?3
       ), 0) ORDER BY c.at`,
    )
    .bind(JSON.stringify([...towns.keys()]), fuel, from)
    .all<PlacedChange & { name: string }>()
  const names = new Map(results.map((r) => [r.id, r.name]))
  return {
    kind,
    from,
    to,
    rows: [...byPlace(results)].flatMap(([id, changes]) =>
      // Every reading saves every town: one missing from the last is gone.
      changes[changes.length - 1].at < span.last
        ? []
        : row(
            { id, name: names.get(id)!, stale: towns.get(id) ?? false },
            changes,
          ),
    ),
  }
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
    first: span?.first ?? row.changed_at,
    last: span?.last ?? row.seen_at,
  }
}

/**
 * A station's price for one fuel at each check, beside its regional median.
 * Reads only its changes since the start, the one before it, and the region's
 * medians, each by key.
 */
export async function getStationHistory(
  db: D1Database,
  { id, fuel, range }: { id: string; fuel: Fuel; range: Range },
): Promise<StationHistory | null> {
  const [summary, span] = await Promise.all([
    getStation(db, id),
    snapshotRange(db),
  ])
  if (!summary || !span) return null
  const since = historyStart(range, span.checked)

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
    mediansSince(db, fuel, summary.station.region, since),
  ])
  const { seenAt } = summary.station
  const points = pointsAt(
    [...before.results, ...changes.results] as Array<PriceChange>,
    medians.results as Array<{ at: number; median: number }>,
    // A station that left the feed has no price after that.
    seenAt < span.last ? seenAt : span.checked,
  )
  return { ...summary, ...placeHistory(points, span.checked) }
}

/** Stations still in the feed whose prices haven't changed in STALE_DAYS. */
export async function getStaleStations(db: D1Database): Promise<StaleStations> {
  const last = (await snapshotRange(db))?.last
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
  const last = (await snapshotRange(db))?.last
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
  const { results } = await db
    .prepare(
      `SELECT * FROM stations
       WHERE ${words.map((_, i) => `instr(search, ?${i + 1})`).join(' AND ')}
       ORDER BY seen_at DESC, name LIMIT 20`,
    )
    .bind(...words)
    .all<StationRow>()
  return results.map(toRecord)
}
