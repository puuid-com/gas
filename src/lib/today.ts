import { DAY } from './history'
import {
  changeOver,
  clock,
  dailyPrices,
  dailySwing,
  hourlyPrices,
  longestPrices,
  priceStanding,
} from './price-patterns'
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
  hours: Array<HourPrices>
  /**
   * The past seven days, with what each cost for the longest. Today comes last,
   * at what it costs now. `hours` has its price from midnight on, null for an
   * hour without a reading.
   */
  week: Array<{
    at: number
    price: number | null
    hours: Array<number | null>
  }>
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

export function fuelToday(
  points: ReadonlyArray<PricePoint>,
): FuelToday | undefined {
  const last = points.at(-1)
  if (!last) return undefined
  const recent = points.filter((p) => p.at > last.at - 8 * DAY)
  const longest = longestPrices(recent)
  const hours = hoursByDay(recent)
  return {
    price: last.price,
    day: changeOver(points, 1)?.cents ?? null,
    sevenDays: changeOver(points, 7)?.cents ?? null,
    standing: priceStanding(points),
    swing: dailySwing(points),
    hours: hourlyPrices(points),
    week: dailyPrices(points)
      .slice(-7)
      .map(({ at, low }, i, { length }) => ({
        at,
        price:
          i === length - 1
            ? last.price
            : low == null
              ? null
              : (longest.get(at) ?? null),
        hours: hours.get(at) ?? [],
      })),
  }
}

/** What to do about the price, the most useful advice first. */
export type Advice =
  /** It usually comes down later today. */
  | { kind: 'wait'; hour: number; cents: number }
  /** This is about when it's cheapest. */
  | { kind: 'cheapest-hour'; hour: number }
  | { kind: 'plain' }

/** Around the cheapest hour, the price is as good as at that hour. */
const NEAR_HOURS = 1

export function adviceFor(fuel: FuelToday, hour: number): Advice {
  const { swing } = fuel
  if (!swing?.reliable) return { kind: 'plain' }
  const wait = swing.cheap - hour
  if (Math.abs(wait) <= NEAR_HOURS)
    return { kind: 'cheapest-hour', hour: swing.cheap }
  return wait > 0
    ? { kind: 'wait', hour: swing.cheap, cents: swing.cents }
    : { kind: 'plain' }
}
