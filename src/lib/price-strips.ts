import { DAY } from './history'
import { clock } from './price-patterns'
import { median, medianGap } from './pricing'
import type { HourRow, PlaceHours, PricePoint } from './history'

const HOUR = 3600

/** The price at each hour, null where it isn't known. */
type HourlyPrices = ReadonlyArray<number | null>

export interface Strip extends Omit<HourRow, 'prices'> {
  prices: HourlyPrices
  now: number
}

const known = (prices: HourlyPrices) => prices.filter((p) => p != null)

/** A place's latest hours, cheapest now first and outdated prices last. */
export function placeStrips(
  { to, rows }: PlaceHours,
  hours: number,
): Array<Strip> {
  const strips = rows.map(({ prices: moves, ...row }) => {
    let next = 0
    let price: number | null = null
    const prices = Array.from({ length: hours }, (_, i) => {
      const at = to - (hours - 1 - i) * HOUR
      while (next < moves.length && moves[next].at <= at)
        price = moves[next++].price
      return price
    })
    const all = known(prices)
    return {
      ...row,
      prices,
      now: prices[hours - 1]!,
      average: all.reduce((sum, p) => sum + p, 0) / all.length,
    }
  })
  return strips
    .sort(
      (a, b) =>
        Number(a.stale) - Number(b.stale) ||
        a.now - b.now ||
        a.average - b.average,
    )
    .map(({ average: _, ...strip }) => strip)
}

export interface Stretch {
  price: number
  /** Its first hour, and the one after its last. */
  start: number
  end: number
}

/** Hours in a row at the same price, put together. */
export function stretches(prices: HourlyPrices) {
  const all: Array<Stretch> = []
  prices.forEach((price, i) => {
    if (price == null) return
    const last = all.at(-1)
    if (last?.end === i && last.price === price) last.end++
    else all.push({ price, start: i, end: i + 1 })
  })
  return all
}

/** The lowest price of all, where it lasted the longest. */
export function lowestStretch(strips: ReadonlyArray<Strip>) {
  return strips
    .flatMap((strip) =>
      stretches(strip.prices).map((stretch) => ({ ...stretch, strip })),
    )
    .reduce<(Stretch & { strip: Strip }) | null>(
      (a, b) =>
        !a ||
        b.price < a.price ||
        (b.price === a.price && b.end - b.start > a.end - a.start)
          ? b
          : a,
      null,
    )
}

export interface StripScale {
  middle: number
  /** Cents from the middle at which a colour is at its strongest. */
  extent: number
}

/** What the colours are measured from: the prices in the picture. */
export function stripScale(rows: ReadonlyArray<HourlyPrices>): StripScale {
  const prices = rows.flatMap(known).sort((a, b) => a - b)
  if (!prices.length) return { middle: 0, extent: 1 }
  const middle = median(prices)
  const gaps = prices
    .map((p) => Math.abs(medianGap(p, middle)))
    .sort((a, b) => a - b)
  // Between what counts as a big difference and what leaves no doubt.
  const extent = gaps[Math.floor(gaps.length * 0.92)]
  return { middle, extent: Math.min(8, Math.max(4, extent)) }
}

/** Hours a check can stand for when the next ones were missed. */
const HOLD_HOURS = 3
/** Fewer than this don't show how a day went. */
const DAY_HOURS = 12

export interface DayStrip {
  /** Noon of that day. */
  at: number
  /** From midnight to midnight, null for the hours to come. */
  prices: Array<number | null>
  low: number
}

/** The latest days checked every hour, today first. */
export function dayStrips(
  points: ReadonlyArray<PricePoint>,
  count = 7,
): Array<DayStrip> {
  const last = points.at(-1)
  if (!last) return []
  const today = clock(last.at).noon
  const days = new Map<number, DayStrip['prices']>()
  points.forEach(({ at, price }, i) => {
    if (at < last.at - (count + 1) * DAY) return
    const from = Math.floor(at / HOUR)
    const next = i + 1 < points.length ? points[i + 1].at : at + HOUR
    const held = Math.max(1, Math.floor(next / HOUR) - from)
    for (let h = 0; h < (held > HOLD_HOURS ? 1 : held); h++) {
      const { noon, hour } = clock((from + h) * HOUR)
      const day = days.get(noon) ?? Array.from({ length: 24 }, () => null)
      day[hour] = price
      days.set(noon, day)
    }
  })
  return [...days]
    .filter(([at, day]) => at === today || known(day).length >= DAY_HOURS)
    .map(([at, prices]) => ({ at, prices, low: Math.min(...known(prices)) }))
    .sort((a, b) => b.at - a.at)
    .slice(0, count)
}
