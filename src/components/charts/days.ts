import { formatDay, formatMonth, formatWeekday } from '#/lib/format'
import { weekdayOf, weeklyPrices } from '#/lib/price-patterns'
import { getLocale } from '#/paraglide/runtime'
import type { DayPrices } from '#/lib/price-patterns'

/** Past this many days, columns stand for weeks and dates for months. */
const LONG = 120
/** Dates that fit side by side on a phone. */
const DATES = 5

/** Where each of `count` equal bands is centred, from 0 to 100. */
export const middleOf = (i: number, count: number) => ((i + 0.5) / count) * 100

/** Columns too thin to see are put together by week. */
export const columnsOf = (days: ReadonlyArray<DayPrices>) =>
  days.length > LONG ? weeklyPrices(days) : days

/** "dim. 20 déc." (fr) / "Sun Dec 20" (en). */
export const dayTitle = (at: number) =>
  `${formatWeekday(weekdayOf(at), getLocale(), 'short')} ${formatDay(at, getLocale())}`

/** The dates under a chart: evenly spaced, the latest always among them. */
export function dateMarks(days: ReadonlyArray<{ at: number }>) {
  const count = days.length
  const long = count > LONG
  const firsts = long
    ? days.flatMap(({ at }, i) =>
        new Date(at * 1000).getUTCDate() === 1 ? [i] : [],
      )
    : days.map((_, i) => i)
  const step = Math.max(1, Math.ceil((firsts.length - 1) / (DATES - 1)))
  return firsts
    .filter((_, i) => (firsts.length - 1 - i) % step === 0)
    .map((i) => ({
      x: middleOf(i, count),
      label: (long ? formatMonth : formatDay)(days[i].at, getLocale()),
    }))
}
