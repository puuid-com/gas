import { medianGap } from './pricing'
import type { PricePoint } from './history'
import type { DayPrices } from './price-patterns'

export function dailyGap({ average, reference }: DayPrices) {
  return average == null || reference == null
    ? null
    : medianGap(average, reference)
}

export interface DayStats {
  low: { price: number; at: number }
  high: { price: number; at: number }
  count: number
  checks: number
  mean: number
  median: number
  q1: number
  q3: number
  deviation: number
  comparison: {
    paired: number
    below: number
    above: number
    equal: number
    mean: number
  } | null
}

/** One vote per observed Quebec day, even as checks go from twice daily to hourly. */
export function analyzeDays(days: ReadonlyArray<DayPrices>): DayStats | null {
  const values: Array<number> = []
  let low = { price: Infinity, at: 0 }
  let high = { price: -Infinity, at: 0 }
  let checks = 0
  let below = 0
  let above = 0
  let paired = 0
  let gapSum = 0
  for (const day of days) {
    if (day.average == null) continue
    checks += day.checks
    values.push(day.average)
    if (day.low != null && day.low <= low.price)
      low = { price: day.low, at: day.at }
    if (day.high != null && day.high >= high.price)
      high = { price: day.high, at: day.at }
    const gap = dailyGap(day)
    if (gap == null) continue
    paired++
    gapSum += gap
    if (gap < 0) below++
    if (gap > 0) above++
  }
  const count = values.length
  if (!count) return null
  values.sort((a, b) => a - b)
  // Linear interpolation, like quantile() in R and pandas.
  const quantile = (share: number) => {
    const index = share * (count - 1)
    const lower = Math.floor(index)
    return (
      values[lower] +
      (values[Math.ceil(index)] - values[lower]) * (index - lower)
    )
  }
  const mean = values.reduce((sum, v) => sum + v, 0) / count
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / count
  return {
    low,
    high,
    count,
    checks,
    mean,
    median: quantile(0.5),
    q1: quantile(0.25),
    q3: quantile(0.75),
    deviation: Math.sqrt(variance),
    comparison: paired
      ? {
          paired,
          below,
          above,
          equal: paired - above - below,
          mean: gapSum / paired,
        }
      : null,
  }
}

/** Equal-width, inclusive bins in tenths. Keep empty intervals and both tails. */
export function dailyHistogram(days: ReadonlyArray<DayPrices>) {
  const values = days.flatMap((d) =>
    d.average == null ? [] : [Math.round(d.average * 10)],
  )
  if (!values.length) return []
  const min = Math.min(...values)
  const max = Math.max(...values)
  let step = 1
  while (Math.floor(max / step) - Math.floor(min / step) >= 24) {
    step *= 10
  }
  const width =
    [step / 5, step / 2].find(
      (w) => w >= 1 && Math.floor(max / w) - Math.floor(min / w) < 24,
    ) ?? step
  const first = Math.floor(min / width)
  const index = (value: number) => Math.floor(value / width) - first
  const bins = Array.from({ length: index(max) + 1 }, (_, i) => ({
    low: ((first + i) * width) / 10,
    high: ((first + i + 1) * width - 1) / 10,
    count: 0,
  }))
  for (const value of values) bins[index(value)].count++
  return bins
}

/** UTC makes both occurrences of the fall clock change unambiguous. */
export function checksCsv(points: ReadonlyArray<PricePoint>, count: number) {
  const rows = ['time_utc,price_cents_l,reference_median_cents_l,gap_cents_l']
  for (let i = points.length - count; i < points.length; i++) {
    const { at, price, reference } = points[i]
    const gap = reference == null ? null : medianGap(price, reference)
    rows.push(
      [new Date(at * 1000).toISOString(), price, reference, gap].join(','),
    )
  }
  return rows.join('\r\n') + '\r\n'
}

/** Missing checks stay blank. DayPrices.at is the calendar day's UTC afternoon. */
export function dailyCsv(days: ReadonlyArray<DayPrices>) {
  const rows = [
    'date,checks,low_cents_l,high_cents_l,mean_cents_l,reference_mean_cents_l,gap_cents_l,increases,cuts',
  ]
  for (const d of days) {
    const date = new Date(d.at * 1000).toISOString().slice(0, 10)
    rows.push(
      [
        date,
        d.checks,
        d.low,
        d.high,
        d.average,
        d.reference,
        dailyGap(d),
        d.raised,
        d.cut,
      ].join(','),
    )
  }
  return rows.join('\r\n') + '\r\n'
}
