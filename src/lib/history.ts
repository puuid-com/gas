import { median } from './pricing'
import { FUELS } from './stations'
import type { Fuel, Station } from './stations'

/** Snapshot times are unix seconds. */
export const DAY = 86_400

/**
 * Prices that haven't moved in this long were probably not updated: retail
 * prices in Quebec usually change several times a week.
 */
export const STALE_DAYS = 7

/**
 * Station prices are checked every hour. The medians are read at these hours
 * only, Quebec time: the daytime price, after the overnight increases, and the
 * evening low, after stations cut prices.
 */
const READING_HOURS = [10, 22]

/** Older history is deleted, which keeps the database within its free size. */
export const KEPT_DAYS = 365

const quebecHour = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto',
  hour: 'numeric',
  hourCycle: 'h23',
})

/** Whether a cron firing (ms) falls on a reading hour in Quebec, DST included. */
export function isReadingHour(ms: number) {
  return READING_HOURS.includes(Number(quebecHour.format(ms)))
}

/** The weekly pattern's window: eight weeks, plus half a week on either side. */
export const PATTERN_DAYS = 63

/** Region key for province-wide stats. */
export const QUEBEC = ''

export const RANGES = ['1w', '1m', '3m', '1y'] as const
export type Range = (typeof RANGES)[number]

const RANGE_DAYS: Record<Range, number> = {
  '1w': 7,
  '1m': 30,
  '3m': 90,
  '1y': KEPT_DAYS,
}

/** Earliest snapshot time a range covers, as of `now` (seconds). */
export function rangeStart(range: Range, now: number) {
  return now - RANGE_DAYS[range] * DAY
}

/** Pages also need the weekly pattern's window, however short the range. */
export function historyStart(range: Range, last: number) {
  return Math.min(rangeStart(range, last), last - PATTERN_DAYS * DAY)
}

/** Whole days a station's prices stayed the same, as of the latest snapshot. */
export function unchangedDays(changedAt: number, seenAt: number) {
  return Math.floor((seenAt - changedAt) / DAY)
}

export function isStale(changedAt: number, seenAt: number) {
  return seenAt - changedAt >= STALE_DAYS * DAY
}

/** A station's price from the hour it appeared; null when it stopped selling. */
export interface PriceChange {
  at: number
  price: number | null
}

/** A place's price at one reading, beside the price it is compared with. */
export interface PricePoint {
  at: number
  price: number
  /** Quebec's median for a region or city, the region's for a station. */
  reference: number | null
}

export type Prices = Record<Fuel, number | null>

export function samePrices(a: Prices, b: Prices) {
  return FUELS.every((f) => a[f] === b[f])
}

/** "Station du Coin, Saint-Jérôme" → "station du coin, saint-jerome" */
export function searchKey(value: string) {
  return value.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export interface SnapshotStation {
  station: Station
  /** When its current prices first appeared. */
  changedAt: number
}

export interface RegionStatRow {
  fuel: Fuel
  region: string
  count: number
  min: number
  median: number
  mean: number
  max: number
  stale: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** Price spread per fuel, for every region and for all of Quebec. */
export function computeRegionStats(
  entries: ReadonlyArray<SnapshotStation>,
  at: number,
): Array<RegionStatRow> {
  const rows: Array<RegionStatRow> = []
  for (const fuel of FUELS) {
    const groups = new Map<string, { prices: Array<number>; stale: number }>()
    for (const { station, changedAt } of entries) {
      const price = station.prices[fuel]
      if (price == null) continue
      const stale = isStale(changedAt, at) ? 1 : 0
      for (const region of [QUEBEC, station.region]) {
        const group = groups.get(region)
        if (group) {
          group.prices.push(price)
          group.stale += stale
        } else groups.set(region, { prices: [price], stale })
      }
    }
    for (const [region, { prices, stale }] of groups) {
      prices.sort((a, b) => a - b)
      rows.push({
        fuel,
        region,
        count: prices.length,
        min: prices[0],
        median: median(prices),
        mean: round2(prices.reduce((sum, p) => sum + p, 0) / prices.length),
        max: prices[prices.length - 1],
        stale,
      })
    }
  }
  return rows
}

/** Shapes returned by the history server functions. */

export interface RegionSummary {
  /** QUEBEC ('') for the whole province. */
  region: string
  count: number
  /** Median at the latest snapshot. */
  median: number
  /** Medians at the latest 10 AM and 10 PM snapshots. */
  day: number | null
  evening: number | null
  /** Median at the range's first snapshot taken at the latest one's hour. */
  start: number | null
}

export interface PriceHistory {
  /** First and latest reading times; null before the first one. */
  first: number | null
  last: number | null
  snapshots: number
  /** Medians since `historyStart`, beside Quebec's for a region. */
  points: Array<PricePoint>
  /** Every region and Quebec, cheapest first. */
  regions: Array<RegionSummary>
}

export interface CityHistory {
  name: string
  points: Array<PricePoint>
}

export interface StationRecord {
  id: string
  name: string
  brand: string | null
  address: string
  city: string
  region: string
  prices: Prices
  changedAt: number
  seenAt: number
}

export interface StationSummary {
  station: StationRecord
  /** First and latest reading times. */
  first: number
  last: number
  /** When its prices were last checked, at or after the latest reading. */
  checkedAt: number
}

/** A station over one range, for one fuel. */
export interface StationHistory extends StationSummary {
  /** Its price at each reading since `historyStart`, beside its region's. */
  points: Array<PricePoint>
  /** Every price since then, starting with the one already posted. */
  changes: Array<PriceChange>
}

export interface StaleStations {
  /** Latest snapshot time; null before the first run. */
  asOf: number | null
  /** Station id → when its prices last changed. */
  changedAt: Record<string, number>
}
