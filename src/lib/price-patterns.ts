import { DAY, PATTERN_DAYS } from './history'
import { median, medianGap } from './pricing'
import type { PriceChange, PricePoint, RegionSummary } from './history'

/**
 * Prices rise overnight and drop through the day, so the two daily readings
 * are only comparable with others taken at the same time.
 */
export const SLOTS = ['day', 'evening'] as const
export type Slot = (typeof SLOTS)[number]

const quebecClock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
})

function clock(at: number) {
  const parts = Object.fromEntries(
    quebecClock.formatToParts(at * 1000).map((p) => [p.type, Number(p.value)]),
  )
  return {
    hour: parts.hour,
    // Noon in Quebec, give or take an hour: the same calendar day everywhere
    // it's formatted, and evenly spaced across clock changes.
    noon: Date.UTC(parts.year, parts.month - 1, parts.day, 17) / 1000,
  }
}

export function slotOf(at: number): Slot {
  return clock(at).hour < 16 ? 'day' : 'evening'
}

export interface DayPrices extends Record<Slot, number | null> {
  /** Noon of that day, unix seconds. */
  at: number
  /**
   * The day's average difference from the reference. Null without both
   * readings: one alone would compare a morning with whole days.
   */
  gap: number | null
}

const average = (values: ReadonlyArray<number>) =>
  values.reduce((sum, v) => sum + v, 0) / values.length

/** One row per calendar day, oldest first; days without a reading stay empty. */
export function dailyPrices(points: ReadonlyArray<PricePoint>) {
  const days = new Map<number, DayPrices>()
  const gaps = new Map<number, Partial<Record<Slot, number>>>()
  for (const p of points) {
    const { noon, hour } = clock(p.at)
    const slot = hour < 16 ? 'day' : 'evening'
    const day = days.get(noon) ?? {
      at: noon,
      day: null,
      evening: null,
      gap: null,
    }
    day[slot] = p.price
    days.set(noon, day)
    if (p.reference == null) continue
    const gap = gaps.get(noon) ?? {}
    gap[slot] = medianGap(p.price, p.reference)
    gaps.set(noon, gap)
    if (gap.day != null && gap.evening != null)
      day.gap = (gap.day + gap.evening) / 2
  }
  if (!days.size) return []
  const rows: Array<DayPrices> = []
  const last = Math.max(...days.keys())
  for (let at = Math.min(...days.keys()); at <= last; at += DAY)
    rows.push(days.get(at) ?? { at, day: null, evening: null, gap: null })
  return rows
}

/** What waiting until evening usually changes, over days with both readings. */
export function eveningDrop(days: ReadonlyArray<DayPrices>) {
  const drops = days.flatMap(({ day, evening }) =>
    day == null || evening == null ? [] : [medianGap(evening, day)],
  )
  if (!drops.length) return null
  return {
    // The middle one: a single day's cut shouldn't promise one every evening.
    typical: median([...drops].sort((a, b) => a - b)),
    lower: drops.filter((d) => d < 0).length,
    total: drops.length,
  }
}

type Reading = Pick<PricePoint, 'at' | 'price'>

/** The latest price against earlier ones from the same time of day. */
function standing(latest: Reading, earlier: ReadonlyArray<Reading>) {
  const higher = earlier.filter(
    (p) => medianGap(p.price, latest.price) > 0,
  ).length
  const lower = earlier.filter(
    (p) => medianGap(p.price, latest.price) < 0,
  ).length
  const total = earlier.length
  return {
    latest,
    first: earlier.at(0) ?? null,
    higher,
    total,
    // Three readings in four on one side; fewer than five say nothing.
    level:
      total < 5
        ? null
        : higher >= total * 0.75
          ? ('low' as const)
          : lower >= total * 0.75
            ? ('high' as const)
            : ('usual' as const),
  }
}

/** The latest reading against earlier ones read at the same time of day. */
export function latestStanding(points: ReadonlyArray<PricePoint>) {
  const latest = points.at(-1)
  if (!latest) return null
  const slot = slotOf(latest.at)
  return standing(
    latest,
    points.slice(0, -1).filter((p) => slotOf(p.at) === slot),
  )
}

/** A price and how long it was posted; null while the fuel wasn't sold. */
export interface PriceStep {
  at: number
  until: number
  price: number | null
}

/**
 * Every price a station posted between two times. A price holds until the next
 * change; a change of another fuel only is not one of this fuel.
 */
export function priceSteps(
  changes: ReadonlyArray<PriceChange>,
  since: number,
  until: number,
) {
  const steps: Array<PriceStep> = []
  changes.forEach(({ at, price }, i) => {
    const end = Math.min(changes.at(i + 1)?.at ?? until, until)
    const start = Math.max(at, since)
    if (end < start || (end === start && i < changes.length - 1)) return
    const previous = steps.at(-1)
    if (previous ? previous.price === price : price == null) {
      if (previous) previous.until = end
    } else steps.push({ at: start, until: end, price })
  })
  return steps
}

/** A station's latest price against the one it had at that hour on other days. */
export function stepStanding(steps: ReadonlyArray<PriceStep>) {
  const sold = steps.flatMap(({ price, ...s }) =>
    price == null ? [] : [{ ...s, price }],
  )
  const now = sold.at(-1)
  if (!now) return null
  const earlier: Array<Reading> = []
  let i = 0
  const days = Math.floor((now.until - sold[0].at) / DAY)
  for (let at = now.until - days * DAY; at < now.until; at += DAY) {
    while (i < sold.length - 1 && sold[i + 1].at <= at) i++
    if (at <= sold[i].until) earlier.push({ at, price: sold[i].price })
  }
  return standing({ at: now.until, price: now.price }, earlier)
}

/** Noon of every day between two times, for the date axis. */
export function noons(from: number, to: number) {
  const days: Array<number> = []
  for (let at = clock(from).noon; at <= to; at += DAY)
    if (at >= from) days.push(at)
  return days
}

export interface PatternCell {
  slot: Slot
  /** 0 = Monday … 6 = Sunday. */
  weekday: number
  /** Average difference from the surrounding week's price, in ¢/L. */
  average: number
  /** Weeks this moment was below or above its week's price, of all measured. */
  below: number
  above: number
  weeks: number
}

/**
 * How each reading of the week usually compares with the week around it. Each
 * is measured against a centred seven-day average, so a month of falling
 * prices doesn't make the later weekdays look cheap. Null until every moment
 * has been measured in two different weeks.
 */
export function weekPattern(points: ReadonlyArray<PricePoint>) {
  const recent = points.filter(
    (p) => p.at > points.at(-1)!.at - PATTERN_DAYS * DAY,
  )
  const cells = new Map<string, Array<number>>()
  for (const p of recent) {
    // The same moment half a week before and after: the window holds seven of
    // each reading only when both ends count for half.
    const around = recent.flatMap((q) => {
      const distance = Math.abs(q.at - p.at)
      if (distance > 3.6 * DAY) return []
      return [{ price: q.price, weight: distance > 3.4 * DAY ? 0.5 : 1 }]
    })
    const weight = around.reduce((sum, q) => sum + q.weight, 0)
    if (weight < 13.5) continue
    const week = around.reduce((sum, q) => sum + q.price * q.weight, 0) / weight
    const { noon, hour } = clock(p.at)
    const weekday = (new Date(noon * 1000).getUTCDay() + 6) % 7
    const key = `${hour < 16 ? 'day' : 'evening'}${weekday}`
    cells.set(key, [...(cells.get(key) ?? []), p.price - week])
  }
  const pattern: Array<PatternCell> = []
  for (const slot of SLOTS)
    for (let weekday = 0; weekday < 7; weekday++) {
      const gaps = cells.get(`${slot}${weekday}`) ?? []
      if (gaps.length < 2) return null
      pattern.push({
        slot,
        weekday,
        average: average(gaps),
        below: gaps.filter((g) => g <= -0.05).length,
        above: gaps.filter((g) => g >= 0.05).length,
        weeks: gaps.length,
      })
    }
  return pattern
}

/** The lowest and highest prices, the latest of each when they repeat. */
export function priceExtremes(
  prices: ReadonlyArray<{ at: number; price: number | null }>,
) {
  const sold = prices.flatMap(({ at, price }) =>
    price == null ? [] : [{ at, price }],
  )
  return {
    low: sold.reduce((a, b) => (b.price <= a.price ? b : a)),
    high: sold.reduce((a, b) => (b.price >= a.price ? b : a)),
  }
}

/** Round axis values covering the prices, at most six of them. */
export function priceTicks(values: ReadonlyArray<number>) {
  const low = Math.min(...values)
  const high = Math.max(...values)
  const step =
    [1, 2, 5, 10, 20, 50].find(
      (n) => Math.ceil(high / n) - Math.floor(low / n) <= 5,
    ) ?? 100
  const from = Math.floor(low / step)
  const to = Math.max(from + 1, Math.ceil(high / step))
  return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step)
}

export type Spread = ReturnType<typeof priceSpread>

/** Stations at each price, leaving the odd outlier off the scale. */
export function priceSpread(prices: ReadonlyArray<number>) {
  const sorted = [...prices].sort((a, b) => a - b)
  const at = (share: number) =>
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]
  const cheap = at(0.1)
  const middle = median(sorted)
  const low = Math.floor(at(0.005))
  const high = Math.floor(at(0.99))
  const bins = Array.from({ length: high - low + 1 }, (_, i) => ({
    price: low + i,
    count: 0,
  }))
  let outside = 0
  for (const p of sorted) {
    const bin = bins.at(Math.floor(p) - low)
    if (p < low || Math.floor(p) > high || !bin) outside++
    else bin.count++
  }
  return {
    bins,
    cheap,
    /** Stations at that price or less: far more than a tenth when many tie. */
    cheapCount: sorted.filter((p) => p <= cheap).length,
    total: sorted.length,
    median: middle,
    min: sorted[0],
    max: sorted[sorted.length - 1],
    outside,
  }
}

/**
 * Every region's medians now and at the start of the range, from its first and
 * last few snapshots. Like is compared with like: a morning against a morning.
 */
export function summarizeRegions(
  rows: ReadonlyArray<{
    region: string
    at: number
    count: number
    median: number
  }>,
  last: number,
): Array<RegionSummary> {
  const slot = slotOf(last)
  const groups = new Map<string, Array<(typeof rows)[number]>>()
  for (const row of [...rows].sort((a, b) => a.at - b.at)) {
    const group = groups.get(row.region)
    if (group) group.push(row)
    else groups.set(row.region, [row])
  }
  return [...groups]
    .flatMap(([region, group]) => {
      const now = group.at(-1)
      if (now?.at !== last) return []
      const latest = (wanted: Slot) =>
        group
          .filter((r) => r.at > last - 1.5 * DAY && slotOf(r.at) === wanted)
          .at(-1)?.median ?? null
      const start = group.find((r) => slotOf(r.at) === slot)
      return [
        {
          region,
          count: now.count,
          median: now.median,
          day: latest('day'),
          evening: latest('evening'),
          start: start && start.at < last ? start.median : null,
        },
      ]
    })
    .sort((a, b) => a.median - b.median || a.region.localeCompare(b.region))
}

/**
 * A station's price at each reading, from the changes that were saved. A
 * price holds until the next change, and ends when the station left the feed.
 */
export function stationPoints(
  changes: ReadonlyArray<PriceChange>,
  medians: ReadonlyArray<{ at: number; median: number }>,
  seenAt: number,
): Array<PricePoint> {
  let next = 0
  let price: number | null = null
  const points: Array<PricePoint> = []
  for (const { at, median: reference } of medians) {
    while (next < changes.length && changes[next].at <= at)
      price = changes[next++].price
    if (price != null && at <= seenAt) points.push({ at, price, reference })
  }
  return points
}
