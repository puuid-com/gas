import { describe, expect, it } from 'vitest'
import {
  dayStrips,
  lowestStretch,
  placeStrips,
  stretches,
  stripScale,
} from './price-strips'
import type { HourRow, PlaceHours } from './history'

/** Midnight in Quebec, at the start of Monday 16 November 2026. */
const MONDAY = Date.UTC(2026, 10, 16, 5) / 1000
const HOUR = 3600

const row = (
  id: string,
  prices: Array<[hour: number, price: number | null]>,
  stale = false,
): HourRow => ({
  id,
  name: id,
  stale,
  prices: prices.map(([hour, price]) => ({ at: MONDAY + hour * HOUR, price })),
})
const place = (...rows: Array<HourRow>): PlaceHours => ({
  kind: 'station',
  from: MONDAY,
  to: MONDAY + 47 * HOUR,
  rows,
})

describe('placeStrips', () => {
  it('holds each price until the next, over the latest hours only', () => {
    const data = place(
      row('a', [
        [0, 150],
        [45, 152],
        [47, 149],
      ]),
    )
    expect(placeStrips(data, 4)).toMatchObject([
      { id: 'a', now: 149, prices: [150, 152, 152, 149] },
    ])
    expect(placeStrips(data, 48)[0].prices).toHaveLength(48)
  })

  it('leaves out the hours before a price was known', () => {
    const data = place(row('a', [[46, 150]]))
    expect(placeStrips(data, 3)[0].prices).toEqual([null, 150, 150])
  })

  it('puts the cheapest now first, and outdated prices last', () => {
    const data = place(
      row('outdated', [[0, 130]], true),
      row('dear', [[0, 160]]),
      row('was dearer', [
        [0, 170],
        [40, 150],
      ]),
      row('cheap', [[0, 150]]),
    )
    expect(placeStrips(data, 24).map((s) => s.id)).toEqual([
      'cheap',
      'was dearer',
      'dear',
      'outdated',
    ])
  })
})

describe('stretches', () => {
  it('puts hours at the same price together, but not over a gap', () => {
    expect(stretches([null, 150, 150, 149, null, 149])).toEqual([
      { price: 150, start: 1, end: 3 },
      { price: 149, start: 3, end: 4 },
      { price: 149, start: 5, end: 6 },
    ])
  })
})

describe('lowestStretch', () => {
  it('finds where the lowest price lasted the longest', () => {
    const strips = placeStrips(
      place(
        row('short', [
          [0, 150],
          [30, 140],
          [31, 150],
        ]),
        row('long', [
          [0, 151],
          [30, 140],
          [33, 151],
        ]),
      ),
      24,
    )
    expect(lowestStretch(strips)).toMatchObject({
      price: 140,
      start: 6,
      end: 9,
      strip: { id: 'long' },
    })
    expect(lowestStretch([])).toBeNull()
  })
})

describe('stripScale', () => {
  it('measures colours from the middle, never on a cent or two', () => {
    expect(
      stripScale([
        [150, 150, 151],
        [null, 150],
      ]),
    ).toEqual({
      middle: 150,
      extent: 4,
    })
    expect(stripScale([[130, 150, 170]]).extent).toBe(8)
    expect(stripScale([[null]]).middle).toBe(0)
  })
})

describe('dayStrips', () => {
  const hourly = (from: number, to: number) =>
    Array.from({ length: to - from }, (_, i) => ({
      at: MONDAY + (from + i) * HOUR + 30,
      price: 150 + ((from + i) % 24),
      reference: null,
    }))

  it('runs from midnight to midnight, today first and unfinished', () => {
    const days = dayStrips(hourly(0, 55))
    expect(days.map((d) => (d.at - MONDAY) / HOUR)).toEqual([60, 36, 12])
    expect(days[0].prices.slice(5, 9)).toEqual([155, 156, null, null])
    expect(days[1]).toMatchObject({ low: 150 })
    expect(days[1].prices[23]).toBe(173)
  })

  it('leaves out the days that were only checked twice', () => {
    const twice = [10, 22].map((hour) => ({
      at: MONDAY + hour * HOUR,
      price: 140,
      reference: null,
    }))
    const days = dayStrips([...twice, ...hourly(24, 50)])
    expect(days).toHaveLength(2)
    expect(dayStrips(twice)).toHaveLength(1)
    expect(dayStrips([])).toEqual([])
  })

  it('holds a price over a missed check, not over a missed evening', () => {
    const points = hourly(0, 24).filter(
      (_, hour) => hour !== 5 && (hour < 15 || hour > 19),
    )
    const [day] = dayStrips(points)
    expect(day.prices.slice(4, 7)).toEqual([154, 154, 156])
    expect(day.prices.slice(14, 21)).toEqual([
      164,
      ...Array.from({ length: 5 }, () => null),
      170,
    ])
  })
})
