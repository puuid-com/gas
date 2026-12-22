import { describe, expect, it } from 'vitest'
import { indexRoute } from './geo'
import {
  cheapestAlongRoute,
  cheapestOf,
  compareAround,
  computeFuelStats,
  median,
  medianGap,
  nearKm,
  priceRange,
  decideStop,
  rateAhead,
  roadBlockCount,
  roadBlocks,
  stationsAheadByHeading,
  stationsAlongRoute,
  tierForGap,
  tierOf,
} from './pricing'
import type { Station } from './stations'

let n = 0
const station = (
  region: string,
  regular: number | null,
  lng = -73.6,
  lat = 45.5,
): Station => ({
  id: `s${++n}`,
  name: `S${n}`,
  brand: null,
  address: '',
  city: '',
  postalCode: '',
  region,
  lng,
  lat,
  prices: { regular, super: null, diesel: null },
})

describe('median', () => {
  it('handles odd and even lengths', () => {
    expect(median([1, 2, 3])).toBe(2)
    expect(median([1, 2, 3, 4])).toBe(2.5)
  })
})

describe('medianGap', () => {
  it('matches the printed tenths when the middle pair is half a tenth apart from its median', () => {
    const reference = median([149.8, 149.9])
    expect(medianGap(149.8, reference)).toBe(-0.1)
    expect(medianGap(149.9, reference)).toBe(0)
    expect(medianGap(151, reference)).toBe(1.1)
  })
})

describe('priceRange', () => {
  it('compares only posted prices regardless of display order', () => {
    expect(priceRange([162, undefined, 141, 153, 149])).toEqual({
      min: 141,
      median: 151,
      max: 162,
    })
  })

  it('omits the summary if no matching station has a price', () => {
    expect(priceRange([])).toBeNull()
    expect(priceRange([undefined])).toBeNull()
  })
})

describe('tierOf', () => {
  it('colours a price by how much it saves or costs, not by its rank', () => {
    expect([-9, -4, -3.9, -1, -0.9, 0, 0.9, 1, 3.9, 4].map(tierOf)).toEqual([
      0, 0, 1, 1, 2, 2, 2, 3, 3, 4,
    ])
  })
})

describe('computeFuelStats', () => {
  const stations = [
    station('A', 180),
    station('A', 170),
    station('A', 170),
    station('A', 190),
    station('B', 160),
    station('B', null),
  ]
  const stats = computeFuelStats(stations, 'regular')

  it('orders regions by their cheapest price', () => {
    expect(stats.regions).toEqual([
      { region: 'B', count: 1, min: 160, median: 160, max: 160 },
      { region: 'A', count: 4, min: 170, median: 175, max: 190 },
    ])
  })

  it('finds every station at the lowest price of its region', () => {
    expect(stats.cheapestIds).toEqual(
      new Set([1, 2, 4].map((i) => stations[i].id)),
    )
  })

  it('skips stations without the fuel', () => {
    expect(stats.province).toMatchObject({ count: 5, min: 160, max: 190 })
    expect(computeFuelStats(stations, 'diesel')).toMatchObject({
      regions: [],
      province: null,
    })
  })
})

const origin = { lng: -73.6, lat: 45.5 }
/** A station this far north of there, in km. */
const upNorth = (km: number, price: number | null) =>
  station('A', price, origin.lng, origin.lat + km / 111.2)

describe('cheapestOf', () => {
  const near = upNorth(1, 175)
  const same = upNorth(4, 175)
  const dear = upNorth(2, 185)
  const old = upNorth(3, 150)
  const none = upNorth(1, null)
  const all = [old, dear, same, none, near]

  it('puts the cheapest first, then the closest', () => {
    const { candidates } = cheapestOf(all, 'regular', { origin })
    expect(candidates.map((c) => c.station)).toEqual([old, near, same, dear])
    expect(candidates[1].distanceKm).toBeCloseTo(1, 1)
  })

  it('never recommends or compares with a price that is out of date', () => {
    const { candidates, range } = cheapestOf(all, 'regular', {
      stale: { [old.id]: 1 },
    })
    expect(candidates.map((c) => c.station)).toEqual([same, near, dear, old])
    expect(candidates[0].distanceKm).toBeNull()
    expect(range).toEqual({ min: 175, median: 175, max: 185 })
  })
})

describe('nearKm', () => {
  const every = (km: number, count: number) =>
    Array.from({ length: count }, (_, i) => upNorth((i + 1) * km, 170))

  it('stays close in a city and reaches further where stations are few', () => {
    expect(nearKm(every(0.1, 50), origin)).toBe(5)
    expect(nearKm(every(1, 50), origin)).toBeCloseTo(12, 0)
    expect(nearKm(every(1, 3), origin)).toBe(40)
    expect(nearKm([], origin)).toBe(40)
  })
})

describe('compareAround', () => {
  const cheap = upNorth(0, 160)
  const others = [1, 2, 3].map((km) => upNorth(km, 170))
  const old = upNorth(1, 120)
  const far = upNorth(200, 100)
  const all = [cheap, ...others, old, far]
  const stale = { [old.id]: 1 }

  it('compares a station with the ones around it that are up to date', () => {
    const around = { km: 40, total: 4, median: 170 }
    expect(compareAround(all, cheap, 'regular', stale)).toEqual({
      ...around,
      cheaper: 0,
    })
    expect(compareAround(all, others[0], 'regular', stale)).toEqual({
      ...around,
      cheaper: 1,
    })
  })

  it('says nothing of an old price, or of a fuel it does not sell', () => {
    expect(compareAround(all, old, 'regular', stale)).toBeNull()
    expect(compareAround(all, cheap, 'diesel', stale)).toBeNull()
  })
})

describe('cheapestAlongRoute', () => {
  // Due east along the 45th parallel, ~78.7 km.
  const line = indexRoute([
    [-74, 45],
    [-73, 45],
  ])
  const onRoad = station('A', 180, -73.9, 45)
  const nearby = station('A', 170, -73.5, 45.01) // ~1.1 km off
  const offRoad = station('B', 170, -73.2, 45.03) // ~3.3 km off
  const cheapFar = station('B', 150, -73.5, 45.2) // ~22 km off
  const noFuel = station('B', null, -73.4, 45)
  const stops = stationsAlongRoute(
    [onRoad, nearby, offRoad, cheapFar, noFuel],
    line,
    5,
  )

  it('keeps stations within the widest corridor', () => {
    expect(stops.map((s) => s.station.id).sort()).toEqual(
      [onRoad.id, nearby.id, offRoad.id, noFuel.id].sort(),
    )
  })

  it('ranks by price, then by closeness to the route', () => {
    const result = cheapestAlongRoute(stops, 'regular', 5)
    expect(result.candidates.map((c) => c.station.id)).toEqual([
      nearby.id,
      offRoad.id,
      onRoad.id,
    ])
    expect(result.cheapestIds).toEqual(new Set([nearby.id, offRoad.id]))
    expect(result.range).toEqual({ min: 170, median: 170, max: 180 })
    expect(result.tiers.get(nearby.id)).toBe(2)
    expect(result.tiers.get(onRoad.id)).toBe(4)
  })

  it('lists a price that is out of date last, without a colour', () => {
    const result = cheapestAlongRoute(stops, 'regular', 5, { [nearby.id]: 1 })
    expect(result.candidates.map((c) => c.station.id)).toEqual([
      offRoad.id,
      onRoad.id,
      nearby.id,
    ])
    expect(result.cheapestIds).toEqual(new Set([offRoad.id]))
    expect(result.tiers.has(nearby.id)).toBe(false)
    expect(result.range?.median).toBe(175)
  })

  it('narrows to the chosen corridor', () => {
    const result = cheapestAlongRoute(stops, 'regular', 2)
    expect(result.candidates.map((c) => c.station.id)).toEqual([
      nearby.id,
      onRoad.id,
    ])
    expect(result.candidates[0].alongKm).toBeCloseTo(39.3, 0)
  })
})

describe('stationsAheadByHeading', () => {
  const here = { lng: -73.6, lat: 45.5 }
  const north = station('R', 1.5, -73.6, 45.55)
  const south = station('R', 1.4, -73.6, 45.48)
  const farNorth = station('R', 1.6, -73.6, 45.7)

  it('keeps stations in front, nearest first', () => {
    const ahead = stationsAheadByHeading(
      [farNorth, south, north],
      'regular',
      here,
      0,
    )
    expect(ahead.map((a) => a.station.id)).toEqual([north.id, farNorth.id])
  })

  it('falls back to every station without a heading', () => {
    const ahead = stationsAheadByHeading([north, south], 'regular', here, null)
    expect(ahead[0].station.id).toBe(south.id)
  })
})

const at = (price: number, distanceKm: number) => ({
  station: station('R', price),
  price,
  distanceKm,
})

describe('roadBlocks', () => {
  it('colours each 10 km stretch by its cheapest tier', () => {
    const blocks = roadBlocks([
      { distanceKm: 3, tier: 3 },
      { distanceKm: 7, tier: 1 },
      { distanceKm: 55, tier: 4 },
    ])
    expect(blocks).toHaveLength(10)
    expect(blocks[0].tier).toBe(1)
    expect(blocks[1].tier).toBe(-1)
    expect(blocks[5].tier).toBe(4)
  })
})

describe('rateAhead', () => {
  it('tiers each station by its gap to the cheapest ahead', () => {
    expect([0, 1, 1.1, 3, 6, 10, 10.1].map(tierForGap)).toEqual([
      0, 0, 1, 1, 2, 3, 4,
    ])
    const rated = rateAhead([at(160, 1), at(150, 5), at(152.5, 9)])
    expect(rated.map((s) => s.tier)).toEqual([3, 0, 1])
  })

  it('leaves out a price that is out of date', () => {
    const old = at(140, 3)
    const rated = rateAhead([at(160, 1), old, at(150, 5)], {
      [old.station.id]: 1,
    })
    expect(rated.map((s) => s.tier)).toEqual([3, -1, 0])
  })
})

describe('decideStop', () => {
  it('has nothing to say without stations ahead', () => {
    expect(decideStop([])).toBeNull()
  })

  it('stops at the next station when driving on saves too little', () => {
    const decision = decideStop([at(170, 1), at(169, 5), at(172, 9)])!
    expect(decision.verdict).toBe('stop')
    expect(decision.pick.price).toBe(170)
    // Skipping it means paying the best price past it.
    expect(decision.other?.price).toBe(169)
    expect(decision.saving).toBe(-1)
  })

  it('drives on when a station ahead saves enough', () => {
    const decision = decideStop([at(170, 1), at(165, 9), at(163, 20)])!
    expect(decision.verdict).toBe('go')
    expect(decision.pick.price).toBe(163)
    expect(decision.other?.price).toBe(170)
    expect(decision.saving).toBe(7)
  })

  it('looks past a marginal saving when a later station saves enough', () => {
    const decision = decideStop([at(170, 1), at(169, 5), at(168, 9)])!
    expect(decision.verdict).toBe('go')
    expect(decision.pick.distanceKm).toBe(9)
    expect(decision.saving).toBe(2)
  })

  it('prefers the nearest of the stations about as cheap as the best', () => {
    const decision = decideStop([at(170, 1), at(163.9, 9), at(163, 40)])!
    expect(decision.pick.distanceKm).toBe(9)
  })

  it('stops at the only station in range', () => {
    const decision = decideStop([at(170, 3)])!
    expect(decision.verdict).toBe('stop')
    expect(decision.other).toBeNull()
  })
})

describe('roadBlockCount', () => {
  it('keeps ten stretches for short ranges and adds detail to long trips', () => {
    expect(roadBlockCount(10)).toBe(10)
    expect(roadBlockCount(100)).toBe(10)
    expect(roadBlockCount(250)).toBe(25)
    expect(roadBlockCount(900)).toBe(30)
  })
})
