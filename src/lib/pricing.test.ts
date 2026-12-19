import { describe, expect, it } from 'vitest'
import { indexRoute } from './geo'
import {
  cheapestAlongRoute,
  cheapestNear,
  computeFuelStats,
  median,
  medianGap,
  priceRange,
  decideStop,
  rateAhead,
  roadBlockCount,
  roadBlocks,
  stationsAheadByHeading,
  stationsAlongRoute,
  stopsAhead,
  tierFor,
  tierForGap,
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

describe('tierFor', () => {
  it('buckets by share of cheaper stations', () => {
    expect([0, 0.1, 0.3, 0.7, 0.9].map(tierFor)).toEqual([0, 1, 2, 3, 4])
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
    expect(stats.regions.map((r) => r.region)).toEqual(['B', 'A'])
    expect(stats.byRegion.get('A')).toMatchObject({
      count: 4,
      min: 170,
      median: 175,
      max: 190,
    })
  })

  it('shares rank and the region star between tied stations', () => {
    const a = stats.byRegion.get('A')!
    expect(a.cheapestIds).toHaveLength(2)
    const ranks = stations.slice(0, 4).map((s) => stats.ranks.get(s.id)!)
    expect(ranks.map((r) => r.rank)).toEqual([3, 1, 1, 4])
    expect(ranks.map((r) => r.regionCheapest)).toEqual([
      false,
      true,
      true,
      false,
    ])
    expect(ranks.map((r) => r.tier)).toEqual([2, 0, 0, 3])
  })

  it('skips stations without the fuel', () => {
    expect(stats.ranks.has(stations[5].id)).toBe(false)
    expect(stats.province).toMatchObject({ count: 5, min: 160, max: 190 })
  })
})

describe('cheapestNear', () => {
  const origin = { lng: -73.6, lat: 45.5 }
  const north = station('A', 185, -73.6, 45.55) // ~5.6 km north
  const south = station('A', 175, -73.6, 45.45) // ~5.6 km south
  const far = station('A', 150, -73.6, 46.5) // >100 km

  it('keeps stations within the radius, cheapest first', () => {
    const result = cheapestNear([north, south, far], 'regular', origin, 10)
    expect(result.candidates.map((c) => c.station.id)).toEqual([
      south.id,
      north.id,
    ])
    expect(result.localMedian).toBe(180)
  })

  it('puts stations ahead first when moving', () => {
    const result = cheapestNear([north, south], 'regular', origin, 10, {
      heading: 0,
      speed: 25,
    })
    expect(result.candidates.map((c) => [c.station.id, c.ahead])).toEqual([
      [north.id, true],
      [south.id, false],
    ])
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
    expect(result.median).toBe(170)
    expect(result.tiers.get(nearby.id)).toBe(0)
    expect(result.tiers.get(onRoad.id)).toBe(2)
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

describe('stopsAhead', () => {
  const line = indexRoute([
    [-74, 45],
    [-73, 45],
  ])
  const early = station('A', 170, -73.9, 45) // ~7.9 km in
  const late = station('A', 180, -73.2, 45) // ~63 km in
  const along = cheapestAlongRoute(
    stationsAlongRoute([early, late], line, 5),
    'regular',
    5,
  )

  it('drops stations already passed, with a little slack', () => {
    expect(stopsAhead(along, 0).map((c) => c.station.id)).toEqual([
      early.id,
      late.id,
    ])
    expect(stopsAhead(along, 8).map((c) => c.station.id)).toEqual([
      early.id,
      late.id,
    ])
    expect(stopsAhead(along, 9).map((c) => c.station.id)).toEqual([late.id])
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
