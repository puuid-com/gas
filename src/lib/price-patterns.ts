import { DAY, PATTERN_DAYS, READING_HOURS } from './history'
import { median, medianGap } from './pricing'
import type { PriceChange, PricePoint, RegionSummary } from './history'

const quebecClock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
})

function readOffset(at: number) {
  const parts = Object.fromEntries(
    quebecClock.formatToParts(at * 1000).map((p) => [p.type, Number(p.value)]),
  )
  const local = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour)
  return local / 1000 - Math.floor(at / 3600) * 3600
}

const midnightOffsets = new Map<number, number>()

/**
 * Seconds from UTC to Quebec's clock. Asking Intl for each of a year's hours
 * is slow, and the answer only moves on the two days the clocks change.
 */
function quebecOffset(at: number) {
  const [before, after] = [0, 1].map((next) => {
    const day = Math.floor(at / DAY) + next
    const offset = midnightOffsets.get(day) ?? readOffset(day * DAY)
    midnightOffsets.set(day, offset)
    return offset
  })
  return before === after ? before : readOffset(at)
}

export function clock(at: number) {
  const local = at + quebecOffset(at)
  const day = Math.floor(local / DAY)
  return {
    hour: Math.floor((local - day * DAY) / 3600),
    // Noon in Quebec, give or take an hour: the same calendar day everywhere
    // it's formatted, and evenly spaced across clock changes.
    noon: day * DAY + 17 * 3600,
    /** Share of the day gone by. */
    progress: (local - day * DAY) / DAY,
  }
}

/** Midnight in Quebec, from the noon of that day. */
export const dayStart = (noon: number) => noon - 17 * 3600 - quebecOffset(noon)

/** Day of the week a day falls on, by its noon: 0 is Monday. */
export const weekdayOf = (noon: number) =>
  (new Date(noon * 1000).getUTCDay() + 6) % 7

const average = (values: ReadonlyArray<number>) =>
  values.reduce((sum, v) => sum + v, 0) / values.length
const middle = (values: ReadonlyArray<number>) =>
  median([...values].sort((a, b) => a - b))
const tenth = (value: number) => Math.round(value * 10) / 10

/** One calendar day of a place's price, or a few put together. */
export interface DayPrices {
  /** Noon of that day, unix seconds. */
  at: number
  /** How many checks went into the average, including unchanged prices. */
  checks: number
  /** Null, like the others, for a day without a reading. */
  low: number | null
  high: number | null
  average: number | null
  /** The average of the price it's compared with. */
  reference: number | null
  /** Times a station raised or cut its price; null where it isn't counted. */
  raised: number | null
  cut: number | null
}

/** One row per calendar day, oldest first. */
export function dailyPrices(
  points: ReadonlyArray<PricePoint & { raised?: number; cut?: number }>,
) {
  const days = new Map<number, Array<(typeof points)[number]>>()
  for (const p of points) {
    const { noon } = clock(p.at)
    const day = days.get(noon)
    if (day) day.push(p)
    else days.set(noon, [p])
  }
  const rows: Array<DayPrices> = []
  if (!days.size) return rows
  const last = Math.max(...days.keys())
  for (let at = Math.min(...days.keys()); at <= last; at += DAY) {
    const day = days.get(at) ?? []
    const prices = day.map((p) => p.price)
    const references = day.flatMap((p) => p.reference ?? [])
    const counted = day.some((p) => p.raised != null)
    rows.push({
      at,
      checks: prices.length,
      low: prices.length ? Math.min(...prices) : null,
      high: prices.length ? Math.max(...prices) : null,
      average: prices.length ? tenth(average(prices)) : null,
      // Only compare the same checks, never one full day with half of one.
      reference:
        references.length && references.length === prices.length
          ? tenth(average(references))
          : null,
      raised: counted ? day.reduce((sum, p) => sum + (p.raised ?? 0), 0) : null,
      cut: counted ? day.reduce((sum, p) => sum + (p.cut ?? 0), 0) : null,
    })
  }
  return rows
}

/** Days put together in sevens, ending on the last one, for a year at a glance. */
export function weeklyPrices(days: ReadonlyArray<DayPrices>) {
  const weeks: Array<DayPrices> = []
  for (let end = days.length; end > 0; end -= 7) {
    const week = days.slice(Math.max(0, end - 7), end)
    const of = (key: keyof DayPrices) => week.flatMap((d) => d[key] ?? [])
    const all = (key: keyof DayPrices, sum: (v: Array<number>) => number) =>
      of(key).length ? sum(of(key)) : null
    const total = (values: Array<number>) => values.reduce((a, b) => a + b, 0)
    weeks.unshift({
      at: week[0].at,
      checks: week.reduce((count, day) => count + day.checks, 0),
      low: all('low', (v) => Math.min(...v)),
      high: all('high', (v) => Math.max(...v)),
      average: all('average', (v) => tenth(average(v))),
      reference: all('reference', (v) => tenth(average(v))),
      raised: all('raised', total),
      cut: all('cut', total),
    })
  }
  return weeks
}

/** What a price is judged against, whatever period the page is showing. */
const STANDING_DAYS = 30
/** Less history than this says nothing about what's usual. */
const STANDING_MIN_DAYS = 5

export type Level = 'low' | 'usual' | 'high'

/** The dearest low price and the cheapest high one. */
export interface Levels {
  low: number
  high: number
}

export function levelOf(price: number, levels: Levels): Level {
  if (price <= levels.low) return 'low'
  return price >= levels.high ? 'high' : 'usual'
}

/** Cents per bar, so a wide spread of prices still draws readable ones. */
const binSize = (low: number, high: number) =>
  [1, 2, 5].find((n) => Math.floor(high / n) - Math.floor(low / n) < 40) ?? 10

/** A price of the past month, and how long it lasted in all. */
interface HeldPrice {
  price: number
  time: number
}

/** Share of the month its price was like that. */
const shareOf = (
  held: ReadonlyArray<HeldPrice>,
  test: (price: number) => boolean,
) =>
  held.reduce((sum, h) => sum + (test(h.price) ? h.time : 0), 0) /
  held.reduce((sum, h) => sum + h.time, 0)

const judge = (
  now: PricePoint,
  levels: Levels,
  held: ReadonlyArray<HeldPrice>,
) => ({
  now,
  level: levelOf(now.price, levels),
  /** Share of the time the price was above or below this one. */
  dearer: shareOf(held, (price) => price > now.price),
  cheaper: shareOf(held, (price) => price < now.price),
})

export type Standing = NonNullable<ReturnType<typeof priceStanding>>

/**
 * The latest price among every price of the past month, each counting for as
 * long as it lasted: the prices of the cheapest quarter of that time are low,
 * those of the dearest quarter are high.
 */
export function priceStanding(points: ReadonlyArray<PricePoint>) {
  const now = points.at(-1)
  if (!now) return null
  const shown = points.filter((p) => p.at >= now.at - STANDING_DAYS * DAY)
  const days = Math.round((now.at - shown[0].at) / DAY)
  if (days < STANDING_MIN_DAYS) return null

  // A reading stands for half the time to the ones on either side of it.
  const times = new Map<number, number>()
  shown.forEach((p, i) => {
    const time = (shown[i + 1] ?? p).at - (i ? shown[i - 1] : p).at
    times.set(p.price, (times.get(p.price) ?? 0) + time)
  })
  const held: Array<HeldPrice> = [...times]
    .map(([price, time]) => ({ price, time }))
    .sort((a, b) => a.price - b.price)
  const total = held.reduce((sum, h) => sum + h.time, 0)
  const quantile = (share: number) => {
    let time = 0
    for (const h of held) {
      time += h.time
      if (time >= total * share) return h.price
    }
    return held[held.length - 1].price
  }
  const [low, high] = [quantile(0.25), quantile(0.75)]
  const levels: Levels = {
    // A price that hardly moved from there isn't a low one, nor a high one.
    low: shareOf(held, (price) => price > low) >= 0.25 ? low : tenth(low - 0.1),
    high:
      shareOf(held, (price) => price < high) >= 0.25 ? high : tenth(high + 0.1),
  }

  const min = held[0].price
  const max = held[held.length - 1].price
  const lastAt = (price: number) =>
    shown.filter((p) => p.price === price).at(-1)!.at

  return {
    days,
    min,
    max,
    /** When it was last that low, and that high. */
    minAt: lastAt(min),
    maxAt: lastAt(max),
    typical: quantile(0.5),
    levels,
    held,
    ...judge(now, levels, held),
  }
}

/** Where another price, read since, falls in that same month. */
export const standingOf = (standing: Standing, now: PricePoint): Standing => ({
  ...standing,
  ...judge(now, standing.levels, standing.held),
})

/**
 * The move since the reading closest to this many days ago; null before the
 * history starts. Once prices are hourly that's the same time of day.
 */
export function changeOver(
  points: ReadonlyArray<{ at: number; price: number }>,
  days: number,
) {
  const now = points.at(-1)
  if (!now) return null
  const target = now.at - days * DAY
  if (points[0].at > target + DAY / 2) return null
  const then = points.reduce((a, b) =>
    Math.abs(b.at - target) < Math.abs(a.at - target) ? b : a,
  )
  return { ...then, cents: medianGap(now.price, then.price) }
}

/** Days that tell what an hour is usually like. */
const HOUR_DAYS = 14
/** Days an hour must have been checked to say what it's usually like. */
const HOUR_SAMPLES = 5
/** Checked every day since the start, when there were only two checks. */
const BASE_HOUR = READING_HOURS[0]

/** The last two weeks of prices, by day then hour, without the latest day. */
function recentHours(points: ReadonlyArray<PricePoint>) {
  const days = new Map<number, Map<number, number>>()
  const last = points.at(-1)
  if (!last) return days
  const today = clock(last.at).noon
  for (const p of points) {
    const { noon, hour } = clock(p.at)
    if (noon === today || noon < today - HOUR_DAYS * DAY) continue
    const day = days.get(noon) ?? new Map<number, number>()
    day.set(hour, p.price)
    days.set(noon, day)
  }
  return days
}

export interface HourPrices {
  hour: number
  /** Where the middle 80% of the last two weeks' prices at that hour sit. */
  usual: [number, number] | null
  yesterday: number | null
  today: number | null
}

/** The latest day, hour by hour, beside the one before and the usual ones. */
export function hourlyPrices(
  points: ReadonlyArray<PricePoint>,
): Array<HourPrices> {
  const last = points.at(-1)
  if (!last) return []
  const { noon: today } = clock(last.at)
  const days = recentHours(points)
  const now = new Map<number, number>()
  for (const p of points) {
    const { noon, hour } = clock(p.at)
    if (noon === today) now.set(hour, p.price)
  }
  return Array.from({ length: 24 }, (_, hour) => {
    const past = [...days.values()]
      .flatMap((day) => day.get(hour) ?? [])
      .sort((a, b) => a - b)
    const at = (share: number) => past[Math.round((past.length - 1) * share)]
    return {
      hour,
      usual: past.length < HOUR_SAMPLES ? null : [at(0.1), at(0.9)],
      yesterday: days.get(today - DAY)?.get(hour) ?? null,
      today: now.get(hour) ?? null,
    }
  })
}

/** Waiting for these should pay, and pay most days. */
function usualDrop(drops: ReadonlyArray<number>) {
  const lower = drops.filter((d) => d > 0).length
  const cents = middle(drops)
  return {
    cents,
    lower,
    total: drops.length,
    reliable: cents >= 1 && lower >= drops.length * 0.75,
  }
}

/** This close to the lowest, as a share of the day's swing, is as good. */
const NEAR_LOW = 0.15

/**
 * The cheapest hours of a usual day, and how far under its dearest they are.
 * They can go past midnight: from 5 PM to midnight is `from` 17, `to` 0.
 */
export function dailySwing(points: ReadonlyArray<PricePoint>) {
  const days = [...recentHours(points).values()]
  // Each hour against the same day's 10 AM, so a falling month doesn't count.
  const hours = Array.from({ length: 24 }, (_, hour) => {
    const gaps = days.flatMap((day) => {
      const price = day.get(hour)
      const base = day.get(BASE_HOUR)
      return price == null || base == null ? [] : [medianGap(price, base)]
    })
    return gaps.length < HOUR_SAMPLES ? [] : [{ hour, gap: middle(gaps) }]
  }).flat()
  if (hours.length < 2) return null
  const cheap = hours.reduce((a, b) => (b.gap < a.gap ? b : a))
  const dear = hours.reduce((a, b) => (b.gap > a.gap ? b : a))

  const low = cheap.gap + (dear.gap - cheap.gap) * NEAR_LOW
  const isLow = (hour: number) =>
    hours.some((h) => h.hour === (hour + 24) % 24 && h.gap <= low)
  let from = cheap.hour
  while (from > cheap.hour - 23 && isLow(from - 1)) from--
  let to = cheap.hour
  while (to < from + 23 && isLow(to + 1)) to++

  const drops = days.flatMap((day) => {
    const [least, most] = [day.get(cheap.hour), day.get(dear.hour)]
    return least == null || most == null ? [] : [medianGap(most, least)]
  })
  return { from: (from + 24) % 24, to: to % 24, ...usualDrop(drops) }
}

/**
 * What the price usually loses from this time of day to the next time it's
 * that hour, tomorrow's if need be. Null when it doesn't on most days.
 */
export function dropUntil(points: ReadonlyArray<PricePoint>, until: number) {
  const last = points.at(-1)
  if (!last) return null
  const { noon: today, hour: now } = clock(last.at)
  const wait = (until - now + 24) % 24
  const hourOf = (at: number) => Math.floor(at / 3600)
  const prices = new Map(points.map((p) => [hourOf(p.at), p.price]))
  const drops = points.flatMap(({ at, price }) => {
    const { noon, hour } = clock(at)
    if (hour !== now || noon === today || noon < today - HOUR_DAYS * DAY)
      return []
    const then = prices.get(hourOf(at) + wait)
    return then == null ? [] : [medianGap(price, then)]
  })
  if (drops.length < HOUR_SAMPLES) return null
  const { cents, reliable } = usualDrop(drops)
  return reliable ? cents : null
}

/** A day's prices against the one before it have to rise this much, in ¢/L. */
const JUMP_CENTS = 4
/** Days a rise can take to reach its top. */
const JUMP_DAYS = 3

/**
 * Retail prices don't climb, they jump: stations undercut one another for days
 * or weeks, then most raise together (an Edgeworth cycle). Each jump comes
 * with the slide that followed, day by day, down to the next one.
 */
export function priceJumps(days: ReadonlyArray<DayPrices>) {
  const sold = days.flatMap(({ at, average: price }) =>
    price == null ? [] : [{ at, price }],
  )
  const jumps: Array<{ from: number; top: number }> = []
  for (let i = 1; i < sold.length; i++) {
    if (sold[i].price - sold[i - 1].price <= 0.5) continue
    const from = i - 1
    while (
      i + 1 < sold.length &&
      i - from < JUMP_DAYS &&
      sold[i + 1].price - sold[i].price > 0.5
    )
      i++
    if (sold[i].price - sold[from].price >= JUMP_CENTS)
      jumps.push({ from, top: i })
  }
  return jumps.map(({ from, top }, i) => {
    const end = i + 1 < jumps.length ? jumps[i + 1].from : sold.length - 1
    return {
      at: sold[top].at,
      rise: tenth(sold[top].price - sold[from].price),
      /** Change since the top, starting at zero on the day of the jump. */
      slide: sold
        .slice(top, end + 1)
        .map((d) => tenth(d.price - sold[top].price)),
    }
  })
}

export type Jump = ReturnType<typeof priceJumps>[number]

/** Hours the weekly pattern puts together. */
export const BLOCK_HOURS = 3

export interface PatternCell {
  /** First hour of the block. */
  hour: number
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
 * How each part of the week usually compares with the week around it. Each
 * reading is measured against a centred seven-day average, so a month of
 * falling prices doesn't make the later weekdays look cheap. A part of the day
 * shows once every weekday has been measured in two different weeks.
 */
export function weekPattern(points: ReadonlyArray<PricePoint>) {
  const last = points.at(-1)
  const recent = last
    ? points.filter((p) => p.at > last.at - PATTERN_DAYS * DAY)
    : []
  // The price added up over time, so any week's average is one subtraction.
  const sums = [0]
  for (let i = 1; i < recent.length; i++) {
    const [a, b] = [recent[i - 1], recent[i]]
    sums.push(sums[i - 1] + ((a.price + b.price) / 2) * (b.at - a.at))
  }
  let left = 0
  let right = 0
  const sumAt = (i: number, at: number) => {
    const p = recent[i]
    if (i + 1 >= recent.length) return sums[i]
    const next = recent[i + 1]
    const price =
      p.price + ((next.price - p.price) * (at - p.at)) / (next.at - p.at)
    return sums[i] + ((p.price + price) / 2) * (at - p.at)
  }

  const cells = new Map<string, Map<number, Array<number>>>()
  for (const p of recent) {
    const [from, to] = [p.at - 3.5 * DAY, p.at + 3.5 * DAY]
    if (from < recent[0].at || to > recent[recent.length - 1].at) continue
    while (left + 1 < recent.length && recent[left + 1].at <= from) left++
    while (right + 1 < recent.length && recent[right + 1].at <= to) right++
    const week = (sumAt(right, to) - sumAt(left, from)) / (7 * DAY)
    const { noon, hour } = clock(p.at)
    const key = `${hour - (hour % BLOCK_HOURS)}-${weekdayOf(noon)}`
    const cell = cells.get(key) ?? new Map<number, Array<number>>()
    cell.set(noon, [...(cell.get(noon) ?? []), p.price - week])
    cells.set(key, cell)
  }

  const pattern: Array<PatternCell> = []
  for (let hour = 0; hour < 24; hour += BLOCK_HOURS) {
    const block = Array.from({ length: 7 }, (_, weekday) =>
      [...(cells.get(`${hour}-${weekday}`)?.values() ?? [])].map(average),
    )
    if (block.some((gaps) => gaps.length < 2)) continue
    block.forEach((gaps, weekday) =>
      pattern.push({
        hour,
        weekday,
        average: average(gaps),
        below: gaps.filter((g) => g <= -0.05).length,
        above: gaps.filter((g) => g >= 0.05).length,
        weeks: gaps.length,
      }),
    )
  }
  return pattern.length ? pattern : null
}

/** Every price in turn, from when it was first seen. */
export function priceMoves(points: ReadonlyArray<PricePoint>) {
  return points.flatMap((p, i) => {
    const before = i ? points[i - 1].price : null
    const cents = before == null ? null : medianGap(p.price, before)
    return cents === 0 ? [] : [{ at: p.at, price: p.price, cents }]
  })
}

/** Round axis values covering the numbers, at most seven of them. */
export function priceTicks(values: ReadonlyArray<number>) {
  const low = Math.min(...values)
  const high = Math.max(...values)
  const step =
    [1, 2, 5, 10, 20, 50, 100, 200, 500].find(
      (n) => Math.ceil(high / n) - Math.floor(low / n) <= 6,
    ) ?? 1000
  const from = Math.floor(low / step)
  const to = Math.max(from + 1, Math.ceil(high / step))
  return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step)
}

/** The price from each hour it moved, and what it was at the start. */
export function hourlyMoves(changes: ReadonlyArray<PriceChange>, from: number) {
  const moves: Array<PriceChange> = []
  for (const change of changes) {
    const at = Math.max(from, Math.floor(change.at / 3600) * 3600)
    // Two in the same hour, or before the start: the latest one counts.
    if (moves.at(-1)?.at === at) moves.pop()
    const price = change.price == null ? null : tenth(change.price)
    if ((moves.at(-1)?.price ?? null) !== price) moves.push({ at, price })
  }
  return moves
}

export type Spread = ReturnType<typeof priceSpread>

/** Stations at each price, leaving the odd outlier off the scale. */
export function priceSpread(prices: ReadonlyArray<number>) {
  const sorted = [...prices].sort((a, b) => a - b)
  const at = (share: number) =>
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))]
  const cheap = at(0.1)
  const step = binSize(at(0.005), at(0.99))
  const binOf = (price: number) => Math.floor(price / step)
  const [first, last] = [binOf(at(0.005)), binOf(at(0.99))]
  const bins = Array.from({ length: last - first + 1 }, (_, i) => ({
    price: (first + i) * step,
    count: 0,
  }))
  let outside = 0
  for (const p of sorted) {
    if (binOf(p) < first || binOf(p) > last) outside++
    else bins[binOf(p) - first].count++
  }
  return {
    bins,
    step,
    cheap,
    /** Stations at that price or less: far more than a tenth when many tie. */
    cheapCount: sorted.filter((p) => p <= cheap).length,
    total: sorted.length,
    median: median(sorted),
    min: sorted[0],
    max: sorted[sorted.length - 1],
    outside,
  }
}

/** Every region's median now, its moves, and its past month, cheapest first. */
export function summarizeRegions(
  rows: ReadonlyArray<{
    region: string
    at: number
    count: number
    median: number
  }>,
  now: number,
): Array<RegionSummary> {
  const groups = new Map<string, Array<PricePoint & { count: number }>>()
  for (const { region, at, count, median: price } of rows) {
    const point = { at, count, price, reference: null }
    const group = groups.get(region)
    if (group) group.push(point)
    else groups.set(region, [point])
  }
  return [...groups]
    .flatMap(([region, group]) => {
      group.sort((a, b) => a.at - b.at)
      const latest = group.at(-1)
      if (latest?.at !== now) return []
      return [
        {
          region,
          count: latest.count,
          median: latest.price,
          day: changeOver(group, 1)?.cents ?? null,
          week: changeOver(group, 7)?.cents ?? null,
          month: changeOver(group, 30)?.cents ?? null,
          trend: dailyPrices(group).flatMap((d) => d.average ?? []),
        },
      ]
    })
    .sort((a, b) => a.median - b.median || a.region.localeCompare(b.region))
}

/**
 * A price at each check, from the changes that were saved. It holds until the
 * next change, and ends when the place left the feed.
 */
export function pointsAt(
  changes: ReadonlyArray<PriceChange>,
  checks: ReadonlyArray<{ at: number; median: number }>,
  until: number,
): Array<PricePoint> {
  let next = 0
  let price: number | null = null
  const points: Array<PricePoint> = []
  for (const { at, median: reference } of checks) {
    while (next < changes.length && changes[next].at <= at)
      price = changes[next++].price
    if (price != null && at <= until) points.push({ at, price, reference })
  }
  return points
}
