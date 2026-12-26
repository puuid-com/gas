import { median } from './pricing'
import { FUELS } from './stations'
import type { DayPrices } from './price-patterns'
import type { Fuel, Station } from './stations'

/** Snapshot times are unix seconds. */
export const DAY = 86_400

/**
 * Prices that haven't moved in this long were probably not updated: retail
 * prices in Quebec usually change several times a week.
 */
export const STALE_DAYS = 7

/**
 * Prices are checked every hour. At these two, Quebec time, the check also
 * goes over every station and city and drops what is too old. Before December
 * 19, 2026 they were the only checks: the daytime price, after the overnight
 * increases, and the evening low, after stations cut prices.
 */
export const READING_HOURS = [10, 22]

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

/** How far back places are compared hour by hour. */
export const PLACE_HOURS = 48

/** Region key for province-wide stats. */
export const QUEBEC = ''

export const RANGES = ['1w', '1m', '3m', '1y'] as const
export type Range = (typeof RANGES)[number]

/** Calendar days each range shows, today included. */
export const RANGE_DAYS: Record<Range, number> = {
  '1w': 7,
  '1m': 30,
  '3m': 90,
  '1y': KEPT_DAYS,
}

/** Pages also need the weekly pattern's window, however short the range. */
export function historyStart(range: Range, now: number) {
  return now - Math.max(RANGE_DAYS[range], PATTERN_DAYS) * DAY
}

/** Whole days a station's prices stayed the same, as of the latest snapshot. */
export function unchangedDays(changedAt: number, seenAt: number) {
  return Math.floor((seenAt - changedAt) / DAY)
}

export function isStale(changedAt: number, seenAt: number) {
  return seenAt - changedAt >= STALE_DAYS * DAY
}

/**
 * The prices to go by: outdated ones don't count, unless a place has no others.
 * Those places are flagged as outdated themselves.
 */
export function withoutStale<T>(
  items: ReadonlyArray<T>,
  stale: (item: T) => boolean,
): ReadonlyArray<T> {
  const current = items.filter((item) => !stale(item))
  return current.length ? current : items
}

/** A station's price from the hour it appeared; null when it stopped selling. */
export interface PriceChange {
  at: number
  price: number | null
}

/** A place's price at one check, beside the price it is compared with. */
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
  /** Its prices at the check before; null for a new station. */
  before: Prices | null
  /** When its current prices first appeared. */
  changedAt: number
}

export interface RegionStatRow {
  fuel: Fuel
  region: string
  /** Stations the prices are from. */
  count: number
  min: number
  median: number
  mean: number
  max: number
  /** Stations whose prices are probably out of date. */
  stale: number
  /** Stations that raised or cut their price since the check before. */
  raised: number
  cut: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

/** Up-to-date price spread per fuel, for every region and all of Quebec. */
export function computeRegionStats(
  entries: ReadonlyArray<SnapshotStation>,
  at: number,
): Array<RegionStatRow> {
  const rows: Array<RegionStatRow> = []
  for (const fuel of FUELS) {
    const groups = new Map<
      string,
      {
        sellers: Array<{ price: number; late: boolean }>
        stale: number
        raised: number
        cut: number
      }
    >()
    for (const { station, before, changedAt } of entries) {
      const price = station.prices[fuel]
      if (price == null) continue
      const previous = before?.[fuel] ?? price
      const late = isStale(changedAt, at)
      for (const region of [QUEBEC, station.region]) {
        const group = groups.get(region) ?? {
          sellers: [],
          stale: 0,
          raised: 0,
          cut: 0,
        }
        group.sellers.push({ price, late })
        if (late) group.stale++
        if (price > previous) group.raised++
        if (price < previous) group.cut++
        groups.set(region, group)
      }
    }
    for (const [region, { sellers, ...counts }] of groups) {
      const prices = withoutStale(sellers, (s) => s.late)
        .map((s) => s.price)
        .sort((a, b) => a - b)
      rows.push({
        fuel,
        region,
        count: prices.length,
        min: prices[0],
        median: median(prices),
        mean: round2(prices.reduce((sum, p) => sum + p, 0) / prices.length),
        max: prices[prices.length - 1],
        ...counts,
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
  /** Median at the latest check. */
  median: number
  /** Its move in ¢/L over a day, a week and 30 days; null without history. */
  day: number | null
  week: number | null
  month: number | null
  /** Its average on each of the past 30 days. */
  trend: Array<number>
}

/** Every region side by side, for one fuel. */
export interface Market {
  /** When prices were first and last checked; null before the first time. */
  first: number | null
  checkedAt: number | null
  /** Every region and Quebec, cheapest first. */
  regions: Array<RegionSummary>
}

/** One place's price, whatever its size, for one fuel. */
export interface PlaceHistory {
  /** At every check of the last PATTERN_DAYS. */
  points: Array<PricePoint>
  /** Day by day, over the range asked for at least. */
  days: Array<DayPrices>
}

export interface CityHistory extends PlaceHistory {
  name: string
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
}

/** One place's prices over the past PLACE_HOURS, among its neighbours'. */
export interface HourRow {
  /** A region's name, a town's id or a station's. */
  id: string
  name: string
  /** A station's street. */
  street?: string
  /** Nobody seems to have updated its prices in a while. */
  stale: boolean
  /** Its price from each hour it moved, the first from the start. */
  prices: Array<PriceChange>
}

/** What each part of a place charged, hour by hour, for one fuel. */
export interface PlaceHours {
  /** Quebec is made of regions, a region of towns and a town of stations. */
  kind: 'region' | 'city' | 'station'
  /** Start of the first and of the latest hour. */
  from: number
  to: number
  rows: Array<HourRow>
}

export interface StationHistory extends StationSummary, PlaceHistory {}

export interface StaleStations {
  /** Latest snapshot time; null before the first run. */
  asOf: number | null
  /** Station id → when its prices last changed. */
  changedAt: Record<string, number>
}
