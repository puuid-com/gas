import { DAY } from './history'
import {
  changeOver,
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
   * at what it costs now.
   */
  week: Array<{ at: number; price: number | null }>
}

export interface Today {
  /** `''` in `region` is all of Quebec, as in the history. */
  place: { name: string; city?: string; region?: string }
  /** Hour of the day in Quebec at the last check. */
  hour: number
  fuels: Partial<Record<Fuel, FuelToday>>
}

export function fuelToday(
  points: ReadonlyArray<PricePoint>,
): FuelToday | undefined {
  const last = points.at(-1)
  if (!last) return undefined
  const longest = longestPrices(points.filter((p) => p.at > last.at - 8 * DAY))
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
