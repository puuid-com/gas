import { angleDiff, bearingDeg, distanceKm, locateOnRoute } from './geo'
import type { LngLat, RouteLine } from './geo'
import type { Fuel, Station } from './stations'

/** How a price compares: 0 = a lot less than usual, 2 = usual, 4 = a lot more. */
export type Tier = 0 | 1 | 2 | 3 | 4

export const TIERS: ReadonlyArray<Tier> = [0, 1, 2, 3, 4]

interface RegionStat {
  region: string
  /** Stations in the region selling this fuel. */
  count: number
  min: number
  median: number
  max: number
}

export interface FuelStats {
  fuel: Fuel
  /** Sorted by regional minimum, cheapest first. */
  regions: Array<RegionStat>
  /** Every station at the lowest price of its region. */
  cheapestIds: Set<string>
  province: { count: number; min: number; median: number; max: number } | null
}

export function median(sorted: ReadonlyArray<number>) {
  const mid = sorted.length >> 1
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

/** Compare the same tenths the two labels show, even for a half-tenth median. */
export function medianGap(price: number, reference: number) {
  return (Math.round(price * 10) - Math.round(reference * 10)) / 10
}

export interface PriceRange {
  min: number
  median: number
  max: number
}

/** The visible rows can be in distance order and include stations without a price. */
export function priceRange(
  values: ReadonlyArray<number | undefined>,
): PriceRange | null {
  const prices = values.filter((price) => price != null).sort((a, b) => a - b)
  if (!prices.length) return null
  return {
    min: prices[0],
    median: median(prices),
    max: prices[prices.length - 1],
  }
}

/** Cents a litre from the usual price that show, then that really count. */
const NOTABLE_CENTS = 1
const BIG_CENTS = 4

/** The colour of a price, by how far it is from the usual one, in cents. */
export function tierOf(gap: number): Tier {
  if (gap <= -BIG_CENTS) return 0
  if (gap <= -NOTABLE_CENTS) return 1
  if (gap < NOTABLE_CENTS) return 2
  return gap < BIG_CENTS ? 3 : 4
}

export function computeFuelStats(
  stations: ReadonlyArray<Station>,
  fuel: Fuel,
): FuelStats {
  const groups = new Map<string, Array<Station>>()
  for (const s of stations) {
    if (s.prices[fuel] == null) continue
    const group = groups.get(s.region)
    if (group) group.push(s)
    else groups.set(s.region, [s])
  }

  const cheapestIds = new Set<string>()
  const regions = [...groups].map(([region, group]): RegionStat => {
    const range = priceRange(group.map((s) => s.prices[fuel]!))!
    for (const s of group)
      if (s.prices[fuel] === range.min) cheapestIds.add(s.id)
    return { region, count: group.length, ...range }
  })
  regions.sort((a, b) => a.min - b.min || a.median - b.median)

  const all = [...groups.values()].flat()
  const province = priceRange(all.map((s) => s.prices[fuel]!))
  return {
    fuel,
    regions,
    cheapestIds,
    province: province && { count: all.length, ...province },
  }
}

export interface Candidate {
  station: Station
  price: number
  /** From where someone stands, when that's known. */
  distanceKm: number | null
}

/**
 * Stations whose price probably isn't theirs any more, by id: nobody updated
 * it in days. They are listed, but never ranked, averaged or recommended.
 */
export type StaleIds = Readonly<Record<string, unknown>>

export interface Nearby {
  /** The cheapest first; prices that are probably out of date come last. */
  candidates: Array<Candidate>
  /** The prices to go by, without the ones that are out of date. */
  range: PriceRange | null
}

/** Rank the stations of a place, or of the part of the map in view. */
export function cheapestOf(
  stations: ReadonlyArray<Station>,
  fuel: Fuel,
  {
    origin = null,
    stale = {},
  }: { origin?: LngLat | null; stale?: StaleIds } = {},
): Nearby {
  const candidates = stations.flatMap((station): Array<Candidate> => {
    const price = station.prices[fuel]
    if (price == null) return []
    const away = origin ? distanceKm(origin, station) : null
    return [{ station, price, distanceKm: away }]
  })
  const late = (c: Candidate) => Number(c.station.id in stale)
  candidates.sort(
    (a, b) =>
      late(a) - late(b) ||
      a.price - b.price ||
      (a.distanceKm ?? 0) - (b.distanceKm ?? 0),
  )
  return {
    candidates,
    range: priceRange(candidates.filter((c) => !late(c)).map((c) => c.price)),
  }
}

/** Enough stations to choose from, without crossing the city for a cent. */
const NEAR = { stations: 12, minKm: 5, maxKm: 40 }

/** How far "near me" reaches: further where stations are few. */
export function nearKm(stations: ReadonlyArray<LngLat>, origin: LngLat) {
  const away = stations
    .map((station) => distanceKm(origin, station))
    .sort((a, b) => a - b)
  return Math.min(
    NEAR.maxKm,
    Math.max(NEAR.minKm, away[NEAR.stations - 1] ?? NEAR.maxKm),
  )
}

/** A price next to the ones around it. */
export interface Around {
  /** How far around the station they are, in km. */
  km: number
  /** How many there are, the station included. */
  total: number
  median: number
  /** How many of them charge less. */
  cheaper: number
}

/** Is that a good price? Null when it can't be told. */
export function compareAround(
  stations: ReadonlyArray<Station>,
  station: Station,
  fuel: Fuel,
  stale: StaleIds = {},
): Around | null {
  const price = station.prices[fuel]
  if (price == null || station.id in stale) return null
  const sellers = stations.filter(
    (s) => s.prices[fuel] != null && !(s.id in stale),
  )
  const km = nearKm(sellers, station)
  const prices = sellers
    .filter((s) => distanceKm(station, s) <= km)
    .map((s) => s.prices[fuel]!)
  const range = priceRange(prices)
  return (
    range && {
      km,
      total: prices.length,
      median: range.median,
      cheaper: prices.filter((p) => p < price).length,
    }
  )
}

export interface RouteStop {
  station: Station
  /** Straight-line distance from the route, in km. */
  offsetKm: number
  /** Distance from the start of the route, in km. */
  alongKm: number
}

/** Every station within `maxKm` of the route, whatever it sells. */
export function stationsAlongRoute(
  stations: ReadonlyArray<Station>,
  line: RouteLine,
  maxKm: number,
): Array<RouteStop> {
  const stops: Array<RouteStop> = []
  for (const station of stations) {
    const pos = locateOnRoute(line, station, maxKm)
    if (pos) stops.push({ station, ...pos })
  }
  return stops
}

export interface RouteCandidate extends RouteStop {
  price: number
}

export interface AlongRoute {
  /**
   * Cheapest first, ties going to the station closest to the route; prices
   * that are probably out of date come last.
   */
  candidates: Array<RouteCandidate>
  /** The prices to go by, without the ones that are out of date. */
  range: PriceRange | null
  /**
   * How each compares with the others on the trip. Out-of-date prices have
   * none.
   */
  tiers: Map<string, Tier>
  /** Every station tied at the corridor's lowest price. */
  cheapestIds: Set<string>
}

export function cheapestAlongRoute(
  stops: ReadonlyArray<RouteStop>,
  fuel: Fuel,
  corridorKm: number,
  stale: StaleIds = {},
): AlongRoute {
  const candidates: Array<RouteCandidate> = []
  for (const stop of stops) {
    const price = stop.station.prices[fuel]
    if (price == null || stop.offsetKm > corridorKm) continue
    candidates.push({ ...stop, price })
  }
  const late = (c: RouteCandidate) => Number(c.station.id in stale)
  candidates.sort(
    (a, b) => late(a) - late(b) || a.price - b.price || a.offsetKm - b.offsetKm,
  )

  const current = candidates.filter((c) => !late(c))
  const range = priceRange(current.map((c) => c.price))
  const tiers = new Map(
    current.map((c) => [
      c.station.id,
      tierOf(medianGap(c.price, range!.median)),
    ]),
  )
  const cheapestIds = new Set(
    current.filter((c) => c.price === range!.min).map((c) => c.station.id),
  )

  return {
    candidates,
    range,
    tiers,
    cheapestIds,
  }
}

/** This far off the course still counts as ahead. */
const AHEAD_CONE_DEG = 60
/** A station this far behind still counts as ahead: GPS lag, a slip road. */
const BEHIND_SLACK_KM = 0.3

/** How far down the road drive mode can look for a station, at most. */
const AHEAD_RANGE_KM = 100

export interface AheadStop {
  station: Station
  price: number
  /** Distance still to drive (route) or straight-line (heading), in km. */
  distanceKm: number
}

/**
 * Stations in the direction of travel within `rangeKm`, nearest first.
 * Without a heading every station counts, so the nearest still shows.
 */
export function stationsAheadByHeading(
  stations: ReadonlyArray<Station>,
  fuel: Fuel,
  origin: LngLat,
  heading: number | null,
  rangeKm = AHEAD_RANGE_KM,
): Array<AheadStop> {
  const out: Array<AheadStop> = []
  for (const station of stations) {
    const price = station.prices[fuel]
    if (price == null) continue
    const d = distanceKm(origin, station)
    if (d > rangeKm) continue
    if (
      heading != null &&
      d >= 0.2 &&
      angleDiff(heading, bearingDeg(origin, station)) > AHEAD_CONE_DEG
    )
      continue
    out.push({ station, price, distanceKm: d })
  }
  return out.sort((a, b) => a.distanceKm - b.distanceKm)
}

/** On a trip: the corridor's stations not yet passed, by distance to go. */
export function stationsAheadOnRoute(
  along: AlongRoute,
  travelledKm: number,
  rangeKm = AHEAD_RANGE_KM,
): Array<AheadStop> {
  const out: Array<AheadStop> = []
  for (const c of along.candidates) {
    const toGo = c.alongKm - travelledKm
    if (toGo < -BEHIND_SLACK_KM || toGo > rangeKm) continue
    out.push({
      station: c.station,
      price: c.price,
      distanceKm: Math.max(0, toGo),
    })
  }
  return out.sort((a, b) => a.distanceKm - b.distanceKm)
}

/**
 * Cents over the cheapest price ahead at which a station drops a tier, so on
 * the road green means "as cheap as it gets from here" and red "about a dime a
 * litre more".
 */
const GAP_TIERS_CENTS = [1, 3, 6, 10] as const

export function tierForGap(cents: number): Tier {
  const i = GAP_TIERS_CENTS.findIndex((limit) => cents <= limit)
  return (i === -1 ? GAP_TIERS_CENTS.length : i) as Tier
}

export interface RatedStop extends AheadStop {
  /**
   * How much dearer than the cheapest station ahead, as a tier; -1 when its
   * price is probably out of date.
   */
  tier: Tier | -1
}

/** Colour the stations ahead against the cheapest of them. */
export function rateAhead(
  stops: ReadonlyArray<AheadStop>,
  stale: StaleIds = {},
): Array<RatedStop> {
  let min = Infinity
  for (const s of stops)
    if (!(s.station.id in stale)) min = Math.min(min, s.price)
  return stops.map((s) => ({
    ...s,
    tier: s.station.id in stale ? -1 : tierForGap(s.price - min),
  }))
}

/** Stretch of road ahead, coloured by the best price on it. */
export interface RoadBlock {
  fromKm: number
  /** Cheapest tier among its stations; -1 when it has none. */
  tier: Tier | -1
}

/**
 * How many stretches to cut `rangeKm` of road into: ten up to 100 km, then
 * one per 10 km so a long trip keeps its detail, as far as a phone can show.
 */
export function roadBlockCount(rangeKm: number) {
  return Math.min(30, Math.max(10, Math.round(rangeKm / 10)))
}

/** Split the road ahead into equal stretches, each with its best tier. */
export function roadBlocks(
  stops: ReadonlyArray<{ distanceKm: number; tier: Tier | -1 }>,
  rangeKm = AHEAD_RANGE_KM,
  count = 10,
): Array<RoadBlock> {
  const size = rangeKm / count
  const blocks: Array<RoadBlock> = Array.from({ length: count }, (_, i) => ({
    fromKm: i * size,
    tier: -1,
  }))
  for (const s of stops) {
    if (s.distanceKm > rangeKm || s.tier === -1) continue
    const block = blocks[Math.min(count - 1, Math.floor(s.distanceKm / size))]
    if (block.tier === -1 || s.tier < block.tier) block.tier = s.tier
  }
  return blocks
}

/** Smallest saving worth driving past the next station for, in cents. */
const WORTH_CENTS = 2
/** A nearer station this close to the lowest price is as good as the lowest. */
const NEAR_ENOUGH_CENTS = 1

export interface StopDecision<T extends AheadStop = AheadStop> {
  /** `stop`: fill up at the next station. `go`: drive on to `pick`. */
  verdict: 'stop' | 'go'
  /** The nearest station ahead: what stopping right now costs. */
  next: T
  /** Where to fill up: `next` when stopping, else the station worth reaching. */
  pick: T
  /**
   * The road not taken: `next` when driving on, else the best station past
   * `next` (null when it is the only one ahead).
   */
  other: T | null
  /**
   * Cents per litre `pick` saves over `other`. Slightly negative when stopping
   * short of a station too marginally cheaper to be worth the wait.
   */
  saving: number
}

/**
 * "Do I stop now or keep going?" for stations ahead, nearest first. Driving on
 * has to save at least `WORTH_CENTS`, and of the stations that cheap the
 * closest wins, so nobody is sent 40 km for a tenth of a cent.
 */
export function decideStop<T extends AheadStop>(
  stops: ReadonlyArray<T>,
): StopDecision<T> | null {
  if (stops.length === 0) return null
  const [next, ...rest] = stops
  const nearestWithin = (pool: ReadonlyArray<T>) => {
    let min = Infinity
    for (const s of pool) min = Math.min(min, s.price)
    return pool.find((s) => s.price <= min + NEAR_ENOUGH_CENTS) ?? null
  }

  const best = nearestWithin(
    rest.filter((s) => next.price - s.price >= WORTH_CENTS),
  )
  if (best) {
    return {
      verdict: 'go',
      next,
      pick: best,
      other: next,
      saving: next.price - best.price,
    }
  }
  const other = nearestWithin(rest)
  return {
    verdict: 'stop',
    next,
    pick: next,
    other,
    saving: other ? other.price - next.price : 0,
  }
}
