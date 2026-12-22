import { describe, expect, it } from 'vitest'
import {
  angleDiff,
  around,
  bearingDeg,
  distanceKm,
  fitView,
  formatDistance,
  formatLatLng,
  indexRoute,
  locateOnRoute,
  parseLatLng,
} from './geo'

const montreal = { lng: -73.5673, lat: 45.5017 }
const quebec = { lng: -71.2082, lat: 46.8139 }

describe('geo', () => {
  it('measures straight-line distance', () => {
    expect(distanceKm(montreal, quebec)).toBeCloseTo(233, -1)
  })

  it('computes compass bearings', () => {
    expect(bearingDeg(montreal, { ...montreal, lat: 46 })).toBeCloseTo(0)
    expect(bearingDeg(montreal, quebec)).toBeGreaterThan(40)
    expect(bearingDeg(montreal, quebec)).toBeLessThan(60)
  })

  it('wraps angle differences', () => {
    expect(angleDiff(350, 10)).toBe(20)
    expect(angleDiff(90, 270)).toBe(180)
  })

  it('formats distances per locale', () => {
    expect(formatDistance(0.43, 'fr')).toBe('430\u00a0m')
    expect(formatDistance(3.24, 'fr')).toBe('3,2\u00a0km')
    expect(formatDistance(3.24, 'en')).toBe('3.2\u00a0km')
    expect(formatDistance(42.6, 'en')).toBe('43\u00a0km')
  })

  it('boxes everything within a distance', () => {
    const [[west, south], [east, north]] = around(quebec, 10)
    expect(distanceKm(quebec, { ...quebec, lat: north })).toBeCloseTo(10, 1)
    expect(distanceKm(quebec, { ...quebec, lat: south })).toBeCloseTo(10, 1)
    expect(distanceKm(quebec, { ...quebec, lng: west })).toBeCloseTo(10, 1)
    expect(distanceKm(quebec, { ...quebec, lng: east })).toBeCloseTo(10, 1)
  })

  it('tells what a map shows once it is moved somewhere', () => {
    const town = around(quebec, 10)
    const [[west, south], [east, north]] = fitView(town, {
      width: 600,
      height: 300,
      maxZoom: 14,
    })
    // As high as asked for, and as wide as the screen allows.
    expect(south).toBeCloseTo(town[0][1], 6)
    expect(north).toBeCloseTo(town[1][1], 6)
    expect(east - west).toBeCloseTo(2 * (town[1][0] - town[0][0]), 2)
    expect((west + east) / 2).toBeCloseTo(quebec.lng, 6)

    // A single point: no closer than the zoom allows.
    const at: [number, number] = [quebec.lng, quebec.lat]
    const close = fitView([at, at], { width: 512, height: 512, maxZoom: 10 })
    expect(close[1][0] - close[0][0]).toBeCloseTo(360 / 2 ** 10, 6)
  })

  it('round-trips URL coordinates', () => {
    expect(formatLatLng(quebec)).toBe('46.81390,-71.20820')
    expect(parseLatLng('46.81390,-71.20820')).toEqual(quebec)
    expect(parseLatLng('nope')).toBeNull()
    expect(parseLatLng('95,10')).toBeNull()
  })
})

describe('route projection', () => {
  // East along the 45th parallel for one degree (~78.7 km), then north.
  const line = indexRoute([
    [-74, 45],
    ...Array.from({ length: 99 }, (_, i): [number, number] => [
      -74 + (i + 1) / 100,
      45,
    ]),
    [-73, 45],
    [-73, 45.5],
  ])

  it('measures the route', () => {
    expect(line.lengthKm).toBeCloseTo(78.6 + 55.6, 0)
    expect(line.chunks.length).toBeGreaterThan(1)
  })

  it('finds offset and distance along the route', () => {
    const pos = locateOnRoute(line, { lng: -73.5, lat: 45.01 }, 5)
    expect(pos?.offsetKm).toBeCloseTo(1.11, 1)
    expect(pos?.alongKm).toBeCloseTo(39.3, 0)
  })

  it('clamps to the ends and to the nearest leg', () => {
    expect(locateOnRoute(line, { lng: -74.01, lat: 45 }, 5)?.alongKm).toBe(0)
    const north = locateOnRoute(line, { lng: -72.99, lat: 45.25 }, 5)
    expect(north?.offsetKm).toBeCloseTo(0.79, 1)
    expect(north?.alongKm).toBeCloseTo(78.6 + 27.8, 0)
  })

  it('ignores points beyond the corridor', () => {
    expect(locateOnRoute(line, { lng: -73.5, lat: 45.1 }, 5)).toBeNull()
    expect(locateOnRoute(line, { lng: -71, lat: 47 }, 5)).toBeNull()
  })
})
