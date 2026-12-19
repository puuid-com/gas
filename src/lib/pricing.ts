import {
  angleDiff,
  bearingDeg,
  boundsOf,
  distanceKm,
  inBounds,
  locateOnRoute,
} from './geo'
import type { Bounds, LngLat, RouteLine } from './geo'
import type { Fuel, Station } from './stations'

/** 0 = cheapest decile in its region … 4 = priciest decile. */
export type Tier = 0 | 1 | 2 | 3 | 4

export const TIERS: ReadonlyArray<Tier> = [0, 1, 2, 3, 4]

export interface RegionStat {
  region: string
  /** Stations in the region selling this fuel. */
  count: number
  min: number
  median: number
  max: number
  /** Every station tied at the regional minimum. */
  cheapestIds: Array<string>
  bounds: Bounds
}

interface StationRank {
  /** 1 + number of stations in the region strictly cheaper (ties share a rank). */
  rank: number
  total: number
  tier: Tier
  regionCheapest: boolean
}

export interface FuelStats {
  fuel: Fuel
  /** Sorted by regional minimum, cheapest first. */
  regions: Array<RegionStat>
  byRegion: Map<string, RegionStat>
  ranks: Map<string, StationRank>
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

/** The visible rows can be in distance order and include stations without a price. */
export function priceRange(values: ReadonlyArray<number | undefined>) {
  const prices = values.filter((price) => price != null).sort((a, b) => a - b)
  if (!prices.length) return null
  return {
    min: prices[0],
    median: median(prices),
    max: prices[prices.length - 1],
  }
}

export function tierFor(fractionCheaper: number): Tier {
  if (fractionCheaper < 0.1) return 0
  if (fractionCheaper < 0.3) return 1
  if (fractionCheaper < 0.7) return 2
  if (fractionCheaper < 0.9) return 3
  return 4
}

export function computeFuelStats(
  stations: ReadonlyArray<Station>,
  fuel: Fuel,
): FuelStats {
  const groups = new Map<string, Array<Station>>()
  const all: Array<number> = []
  for (const s of stations) {
    const price = s.prices[fuel]
    if (price == null) continue
    all.push(price)
    const group = groups.get(s.region)
    if (group) group.push(s)
    else groups.set(s.region, [s])
  }

  const ranks = new Map<string, StationRank>()
  const regions: Array<RegionStat> = []

  for (const [region, group] of groups) {
    group.sort((a, b) => a.prices[fuel]! - b.prices[fuel]!)
    const prices = group.map((s) => s.prices[fuel]!)
    const min = prices[0]

    let cheaper = 0
    for (let i = 0; i < group.length; i++) {
      if (i > 0 && prices[i] > prices[i - 1]) cheaper = i
      ranks.set(group[i].id, {
        rank: cheaper + 1,
        total: group.length,
        tier: tierFor(cheaper / group.length),
        regionCheapest: prices[i] === min,
      })
    }

    regions.push({
      region,
      count: group.length,
      min,
      median: median(prices),
      max: prices[prices.length - 1],
      cheapestIds: group.filter((s) => s.prices[fuel] === min).map((s) => s.id),
      bounds: boundsOf(group)!,
    })
  }

  regions.sort((a, b) => a.min - b.min || a.median - b.median)
  all.sort((a, b) => a - b)

  return {
    fuel,
    regions,
    byRegion: new Map(regions.map((r) => [r.region, r])),
    ranks,
    province: all.length
      ? {
          count: all.length,
          min: all[0],
          median: median(all),
          max: all[all.length - 1],
        }
      : null,
  }
}

interface Candidate {
  station: Station
  price: number
  distanceKm: number | null
  ahead: boolean
}

export interface Nearby {
  candidates: Array<Candidate>
  /** Median price of every station considered (radius or viewport). */
  localMedian: number | null
  considered: number
}

/** Moving faster than ~11 km/h counts as driving for "ahead" ranking. */
const MOVING_MPS = 3
const AHEAD_CONE_DEG = 60

export function cheapestNear(
  stations: ReadonlyArray<Station>,
  fuel: Fuel,
  origin: LngLat,
  radiusKm: number,
  motion: { heading: number | null; speed: number | null } = {
    heading: null,
    speed: null,
  },
): Nearby {
  const moving =
    motion.heading != null && motion.speed != null && motion.speed >= MOVING_MPS

  const pool: Array<Candidate> = []
  for (const station of stations) {
    const price = station.prices[fuel]
    if (price == null) continue
    const d = distanceKm(origin, station)
    if (d > radiusKm) continue
    const ahead =
      moving &&
      (d < 0.2 ||
        angleDiff(motion.heading!, bearingDeg(origin, station)) <=
          AHEAD_CONE_DEG)
    pool.push({ station, price, distanceKm: d, ahead })
  }

  return rank(pool, moving)
}

export function cheapestInBounds(
  stations: ReadonlyArray<Station>,
  fuel: Fuel,
  bounds: Bounds,
  origin: LngLat | null,
): Nearby {
  const pool: Array<Candidate> = []
  for (const station of stations) {
    const price = station.prices[fuel]
    if (price == null || !inBounds(station, bounds)) continue
    pool.push({
      station,
      price,
      distanceKm: origin ? distanceKm(origin, station) : null,
      ahead: false,
    })
  }
  return rank(pool, false)
}

function rank(pool: Array<Candidate>, preferAhead: boolean): Nearby {
  const prices = pool.map((c) => c.price).sort((a, b) => a - b)
  pool.sort(
    (a, b) =>
      (preferAhead ? Number(b.ahead) - Number(a.ahead) : 0) ||
      a.price - b.price ||
      (a.distanceKm ?? 0) - (b.distanceKm ?? 0),
  )
  return {
    candidates: pool,
    localMedian: prices.length ? median(prices) : null,
    considered: pool.length,
  }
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
  /** Cheapest first; ties go to the station closest to the route. */
  candidates: Array<RouteCandidate>
  median: number | null
  /** Tier within this corridor, so the colours compare stations on the trip. */
  tiers: Map<string, Tier>
  /** Every station tied at the corridor's lowest price. */
  cheapestIds: Set<string>
}

export function cheapestAlongRoute(
  stops: ReadonlyArray<RouteStop>,
  fuel: Fuel,
  corridorKm: number,
): AlongRoute {
  const candidates: Array<RouteCandidate> = []
  for (const stop of stops) {
    const price = stop.station.prices[fuel]
    if (price == null || stop.offsetKm > corridorKm) continue
    candidates.push({ ...stop, price })
  }
  candidates.sort((a, b) => a.price - b.price || a.offsetKm - b.offsetKm)

  const tiers = new Map<string, Tier>()
  const cheapestIds = new Set<string>()
  let cheaper = 0
  candidates.forEach((c, i) => {
    if (i > 0 && c.price > candidates[i - 1].price) cheaper = i
    tiers.set(c.station.id, tierFor(cheaper / candidates.length))
    if (c.price === candidates[0].price) cheapestIds.add(c.station.id)
  })

  return {
    candidates,
    median: candidates.length ? median(candidates.map((c) => c.price)) : null,
    tiers,
    cheapestIds,
  }
}

/** A station this far behind still counts as ahead: GPS lag, a slip road. */
const BEHIND_SLACK_KM = 0.3

/** Drive mode on a trip: the candidates not yet passed, cheapest first. */
export function stopsAhead(along: AlongRoute, travelledKm: number) {
  return along.candidates.filter(
    (c) => c.alongKm >= travelledKm - BEHIND_SLACK_KM,
  )
}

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
 * Cents over the cheapest price ahead at which a station drops a tier. Unlike
 * the regional ranks these are money, so green always means "as cheap as it
 * gets from here" and red "about a dime a litre more".
 */
const GAP_TIERS_CENTS = [1, 3, 6, 10] as const

export function tierForGap(cents: number): Tier {
  const i = GAP_TIERS_CENTS.findIndex((limit) => cents <= limit)
  return (i === -1 ? GAP_TIERS_CENTS.length : i) as Tier
}

export interface RatedStop extends AheadStop {
  /** How much dearer than the cheapest station ahead, as a tier. */
  tier: Tier
}

/** Colour the stations ahead against the cheapest of them. */
export function rateAhead(stops: ReadonlyArray<AheadStop>): Array<RatedStop> {
  let min = Infinity
  for (const s of stops) min = Math.min(min, s.price)
  return stops.map((s) => ({ ...s, tier: tierForGap(s.price - min) }))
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
