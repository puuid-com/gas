import { DAY } from './history'
import {
  changeOver,
  clock,
  dailyPrices,
  dailySwing,
  dropUntil,
  hourlyPrices,
  priceStanding,
  standingOf,
} from './price-patterns'
import { medianGap } from './pricing'
import type { HourPrices, Standing } from './price-patterns'
import type { PricePoint } from './history'
import type { Fuel } from './stations'

/** Somewhere prices are kept: a city, a region, or all of Quebec (`''`). */
export type PlaceRef = { city: string } | { region: string }

type Swing = NonNullable<ReturnType<typeof dailySwing>>

/** What the front page says about one fuel, worked out on the server. */
export interface FuelToday {
  price: number
  /** Its move over 24 hours and over 7 days, in ¢/L. */
  day: number | null
  sevenDays: number | null
  standing: Standing | null
  swing: Swing | null
  /** What it usually loses from now until the cheapest hours, in ¢/L. */
  drop: number | null
  hours: Array<HourPrices>
  /**
   * The past seven days, each at the same time of day as now: prices move so
   * much within a day that another hour would compare nothing. Today comes
   * last. `hours` has its price from midnight on, null for an hour without a
   * reading.
   */
  week: Array<{
    at: number
    price: number | null
    hours: Array<number | null>
  }>
  /** Its price at every hour seven days ago, like the ones of `week`. */
  weekAgo: Array<number | null>
}

export interface Today {
  /** `''` in `region` is all of Quebec, as in the history. */
  place: { name: string; city?: string; region?: string }
  /** Hour of the day in Quebec at the last check. */
  hour: number
  fuels: Partial<Record<Fuel, FuelToday>>
}

/** The price at every hour of each day, keyed by its noon. */
function hoursByDay(points: ReadonlyArray<PricePoint>) {
  const days = new Map<number, FuelToday['week'][number]['hours']>()
  for (const { at, price } of points) {
    const { noon, hour } = clock(at)
    const hours = days.get(noon) ?? Array.from({ length: 24 }, () => null)
    hours[hour] = price
    days.set(noon, hours)
  }
  return days
}

/** The price at an hour: the last one read by then, else the next one. */
const priceAt = (hours: ReadonlyArray<number | null>, hour: number) =>
  hours
    .slice(0, hour + 1)
    .filter((price) => price != null)
    .at(-1) ??
  hours.find((price) => price != null) ??
  null

export function fuelToday(
  points: ReadonlyArray<PricePoint>,
): FuelToday | undefined {
  const last = points.at(-1)
  if (!last) return undefined
  const recent = points.filter((p) => p.at > last.at - 9 * DAY)
  const hours = hoursByDay(recent)
  const { hour, noon } = clock(last.at)
  const swing = dailySwing(points)
  return {
    price: last.price,
    day: changeOver(points, 1)?.cents ?? null,
    sevenDays: changeOver(points, 7)?.cents ?? null,
    standing: priceStanding(points),
    swing,
    drop: swing?.reliable ? dropUntil(points, swing.from) : null,
    hours: hourlyPrices(points),
    week: dailyPrices(points)
      .slice(-7)
      .map(({ at }) => {
        const day = hours.get(at) ?? []
        return { at, price: priceAt(day, hour), hours: day }
      }),
    weekAgo: hours.get(noon - 7 * DAY) ?? [],
  }
}

/**
 * The same with the price stations post right now, read at `at`, in place of
 * the last hourly check's. Every day is then compared at that time.
 */
export function withLivePrice(
  today: Today,
  fuel: Fuel,
  { at, price }: { at: number; price: number },
): Today {
  const checked = today.fuels[fuel]
  const { hour, noon } = clock(at)
  // Prices from before the check, or from a day it doesn't know of yet.
  if (!checked || checked.week.at(-1)?.at !== noon || hour < today.hour)
    return today
  const week = checked.week.map((day) => {
    if (day.at !== noon) return { ...day, price: priceAt(day.hours, hour) }
    const hours = day.hours.map((read, h) => (h === hour ? price : read))
    return { at: noon, price, hours }
  })
  const since = (then: number | null | undefined) =>
    then == null ? null : medianGap(price, then)
  const live: FuelToday = {
    ...checked,
    price,
    day: since(week.at(-2)?.price),
    sevenDays: since(priceAt(checked.weekAgo, hour)),
    standing:
      checked.standing &&
      standingOf(checked.standing, { at, price, reference: null }),
    week,
  }
  return { ...today, hour, fuels: { ...today.fuels, [fuel]: live } }
}

/** What to do about the price, the most useful advice first. */
export type Advice =
  /** It usually comes down later today, or at midnight tonight. */
  | { kind: 'wait'; hour: number; cents: number }
  /** These are about its cheapest hours. */
  | { kind: 'cheapest-hour' }
  | { kind: 'plain' }

export function adviceFor(fuel: FuelToday, hour: number): Advice {
  const { swing, drop } = fuel
  if (!swing?.reliable) return { kind: 'plain' }
  const { from, to } = swing
  const after = (start: number, end: number) => (end - start + 24) % 24
  if (after(from, hour) <= after(from, to)) return { kind: 'cheapest-hour' }
  // Midnight is the one to come, not the one this day began with.
  return drop != null && (from || 24) > hour
    ? { kind: 'wait', hour: from, cents: drop }
    : { kind: 'plain' }
}
