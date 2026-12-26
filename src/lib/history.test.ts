import { describe, expect, it } from 'vitest'
import {
  DAY,
  QUEBEC,
  computeRegionStats,
  historyStart,
  isReadingHour,
  isStale,
  samePrices,
  searchKey,
  unchangedDays,
} from './history'
import type { Station } from './stations'

let n = 0
const station = (
  region: string,
  regular: number | null,
  diesel: number | null = null,
): Station => ({
  id: `s${++n}`,
  name: `S${n}`,
  brand: null,
  address: '',
  city: '',
  postalCode: '',
  region,
  lng: -73.6,
  lat: 45.5,
  prices: { regular, super: null, diesel },
})

describe('staleness', () => {
  it('flags prices unchanged for a week', () => {
    expect(isStale(0, 7 * DAY)).toBe(true)
    expect(isStale(0, 7 * DAY - 1)).toBe(false)
    expect(unchangedDays(0, 9.5 * DAY)).toBe(9)
  })
})

describe('samePrices', () => {
  it('compares every fuel, including missing ones', () => {
    const a = { regular: 170.9, super: null, diesel: 190.9 }
    expect(samePrices(a, { ...a })).toBe(true)
    expect(samePrices(a, { ...a, super: 199.9 })).toBe(false)
    expect(samePrices(a, { ...a, regular: 171.9 })).toBe(false)
  })
})

describe('historyStart', () => {
  it("covers the range, and at least the weekly pattern's weeks", () => {
    expect(historyStart('1w', 100 * DAY)).toBe(37 * DAY)
    expect(historyStart('1y', 400 * DAY)).toBe(35 * DAY)
  })
})

describe('searchKey', () => {
  it('drops case and accents', () => {
    expect(searchKey('Énergie Saint-Jérôme')).toBe('energie saint-jerome')
  })
})

describe('computeRegionStats', () => {
  const at = 30 * DAY
  const was = (regular: number, diesel: number | null = null) => ({
    regular,
    super: null,
    diesel,
  })
  const entries = [
    { station: station('A', 170, 200), before: was(175, 200), changedAt: at },
    { station: station('A', 172), before: was(172), changedAt: at - 10 * DAY },
    { station: station('A', 180), before: was(178), changedAt: at },
    { station: station('B', 160), before: null, changedAt: at - 8 * DAY },
    { station: station('B', null), before: null, changedAt: 0 },
  ]
  const rows = computeRegionStats(entries, at)
  const find = (fuel: string, region: string) =>
    rows.find((r) => r.fuel === fuel && r.region === region)

  it('leaves outdated prices out of each region and all of Quebec', () => {
    expect(find('regular', 'A')).toEqual({
      fuel: 'regular',
      region: 'A',
      count: 2,
      min: 170,
      median: 175,
      mean: 175,
      max: 180,
      stale: 1,
      raised: 1,
      cut: 1,
    })
    expect(find('regular', QUEBEC)).toMatchObject({
      count: 2,
      min: 170,
      median: 175,
      max: 180,
      stale: 2,
      raised: 1,
      cut: 1,
    })
  })

  it('goes by outdated prices where there are no others', () => {
    expect(find('regular', 'B')).toMatchObject({
      count: 1,
      median: 160,
      stale: 1,
    })
  })

  it('skips fuels a region does not sell', () => {
    expect(find('diesel', 'A')).toMatchObject({
      count: 1,
      median: 200,
      cut: 0,
    })
    expect(find('diesel', 'B')).toBeUndefined()
    expect(find('super', QUEBEC)).toBeUndefined()
  })
})

describe('isReadingHour', () => {
  const at = (iso: string) => Date.parse(iso)

  it('is 10 AM and 10 PM Quebec time in winter', () => {
    expect(isReadingHour(at('2026-11-18T15:00:00Z'))).toBe(true)
    expect(isReadingHour(at('2026-11-19T03:00:00Z'))).toBe(true)
    expect(isReadingHour(at('2026-11-18T14:00:00Z'))).toBe(false)
    expect(isReadingHour(at('2026-11-19T02:00:00Z'))).toBe(false)
  })

  it('and in summer time', () => {
    expect(isReadingHour(at('2026-07-15T14:00:00Z'))).toBe(true)
    expect(isReadingHour(at('2026-07-16T02:00:00Z'))).toBe(true)
    expect(isReadingHour(at('2026-07-15T15:00:00Z'))).toBe(false)
    expect(isReadingHour(at('2026-07-16T03:00:00Z'))).toBe(false)
  })
})
