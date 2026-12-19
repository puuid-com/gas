import { describe, expect, it } from 'vitest'
import { DAY } from './history'
import {
  dailyPrices,
  eveningDrop,
  latestStanding,
  noons,
  priceSpread,
  priceSteps,
  priceTicks,
  slotOf,
  stationPoints,
  stepStanding,
  summarizeRegions,
  weekPattern,
} from './price-patterns'

/** 10 AM in Quebec on Monday 16 November 2026, after the clocks went back. */
const MONDAY = Date.UTC(2026, 10, 16, 15) / 1000

/** Two readings a day from that Monday, priced by day number and slot. */
const readings = (
  days: number,
  price: (day: number, evening: boolean) => number,
  reference: number | null = null,
) =>
  Array.from({ length: days * 2 }, (_, i) => ({
    at: MONDAY + i * (DAY / 2),
    price: price(i >> 1, i % 2 === 1),
    reference,
  }))

describe('slotOf', () => {
  it('follows the Quebec clock in winter and summer', () => {
    expect(slotOf(MONDAY)).toBe('day')
    expect(slotOf(MONDAY + DAY / 2)).toBe('evening')
    expect(slotOf(Date.parse('2026-07-15T14:00:00Z') / 1000)).toBe('day')
    expect(slotOf(Date.parse('2026-07-16T02:00:00Z') / 1000)).toBe('evening')
  })
})

describe('dailyPrices', () => {
  it('pairs the two readings of a day and averages their gap', () => {
    const days = dailyPrices(
      readings(2, (d, pm) => 160 + d - (pm ? 4 : 0), 158),
    )
    expect(days).toHaveLength(2)
    expect(days[0]).toMatchObject({ day: 160, evening: 156, gap: 0 })
    expect(days[1]).toMatchObject({ day: 161, evening: 157, gap: 1 })
  })

  it('leaves the gap out until the evening is in', () => {
    const days = dailyPrices(readings(2, () => 160, 158).slice(0, -1))
    expect(days.map((d) => d.gap)).toEqual([2, null])
  })

  it('keeps a missed day as a hole', () => {
    const points = readings(3, () => 160).filter((_, i) => i < 2 || i > 3)
    expect(dailyPrices(points).map((d) => d.day)).toEqual([160, null, 160])
  })

  it('is evenly spaced when the clocks change', () => {
    const days = dailyPrices(
      ['2026-10-31T14:00:00Z', '2026-11-01T15:00:00Z'].map((iso) => ({
        at: Date.parse(iso) / 1000,
        price: 160,
        reference: null,
      })),
    )
    expect(days).toHaveLength(2)
  })

  it('handles no readings', () => {
    expect(dailyPrices([])).toEqual([])
  })
})

describe('eveningDrop', () => {
  it('counts only days with both readings', () => {
    const points = readings(3, (d, pm) => (pm ? 160 - d * 3 : 160)).slice(0, -1)
    expect(eveningDrop(dailyPrices(points))).toEqual({
      typical: -1.5,
      lower: 1,
      total: 2,
    })
    expect(eveningDrop([])).toBeNull()
  })
})

describe('latestStanding', () => {
  it('ignores readings from the other time of day', () => {
    // Evenings are always cheaper; the last evening is the dearest of them.
    const points = readings(8, (d, pm) => (pm ? 140 + d : 170))
    expect(latestStanding(points)).toMatchObject({
      higher: 0,
      total: 7,
      level: 'high',
      first: { price: 140 },
    })
  })

  it('says nothing from a handful of readings', () => {
    expect(latestStanding(readings(4, () => 160))?.level).toBeNull()
    expect(latestStanding([])).toBeNull()
  })

  it('calls a flat price usual', () => {
    expect(latestStanding(readings(8, () => 160))?.level).toBe('usual')
  })
})

describe('weekPattern', () => {
  it('finds the weekly low in prices that fall all month', () => {
    const points = readings(
      35,
      (d, pm) => 180 - d * 0.5 - (pm ? 4 : 0) - (d % 7 === 2 ? 5 : 0),
    )
    const pattern = weekPattern(points)!
    expect(pattern).toHaveLength(14)
    const best = pattern.reduce((a, b) => (b.average < a.average ? b : a))
    expect(best).toMatchObject({ slot: 'evening', weekday: 2 })
    expect(best.below).toBe(best.weeks)
    // Other days differ only by the time of day, not by the falling trend.
    const days = pattern.filter((c) => c.slot === 'day' && c.weekday !== 2)
    const averages = days.map((c) => c.average)
    expect(Math.max(...averages) - Math.min(...averages)).toBeLessThan(0.01)
  })

  it('waits for two measured weeks', () => {
    expect(weekPattern(readings(14, () => 160))).toBeNull()
    expect(weekPattern([])).toBeNull()
  })
})

describe('priceTicks', () => {
  it('covers the prices with round steps', () => {
    expect(priceTicks([149.9, 166.9])).toEqual([145, 150, 155, 160, 165, 170])
    expect(priceTicks([160, 160])).toEqual([160, 161])
  })
})

describe('priceSpread', () => {
  it('counts every station tied at the low price', () => {
    const prices = [149.9, 149.9, 149.9, 155.9, 156.9]
    expect(priceSpread(prices)).toMatchObject({
      cheap: 149.9,
      cheapCount: 3,
      total: 5,
    })
  })

  it('leaves outliers off the scale but counts them', () => {
    const prices = [
      ...Array.from({ length: 199 }, (_, i) => 150.9 + (i % 5)),
      239.3,
    ]
    const spread = priceSpread(prices)
    expect(spread.bins.map((b) => b.price)).toEqual([150, 151, 152, 153, 154])
    expect(spread.outside).toBe(1)
    expect(spread.max).toBe(239.3)
    expect(spread.cheap).toBe(150.9)
  })
})

describe('summarizeRegions', () => {
  const H = DAY / 2
  const row = (region: string, at: number, price: number) => ({
    region,
    at,
    count: 9,
    median: price,
  })

  it('compares the latest morning with the first morning', () => {
    const last = MONDAY + 10 * DAY
    const rows = [
      // The range opens on an evening, which isn't comparable.
      row('B', MONDAY + H, 150),
      row('B', MONDAY + 2 * H, 170),
      row('B', last - H, 155),
      row('B', last, 165),
      row('A', last, 140),
      row('Gone', last - H, 130),
    ]
    expect(summarizeRegions(rows, last)).toEqual([
      {
        region: 'A',
        count: 9,
        median: 140,
        day: 140,
        evening: null,
        start: null,
      },
      {
        region: 'B',
        count: 9,
        median: 165,
        day: 165,
        evening: 155,
        start: 170,
      },
    ])
  })
})

describe('stationPoints', () => {
  const medians = [1, 2, 3, 4].map((at) => ({ at, median: 160 }))

  it('holds each price until the next change', () => {
    const changes = [
      { at: 0, price: 150 },
      { at: 3, price: 155 },
    ]
    expect(stationPoints(changes, medians, 4).map((p) => p.price)).toEqual([
      150, 150, 155, 155,
    ])
  })

  it('leaves out snapshots without the station or the fuel', () => {
    const changes = [
      { at: 2, price: 150 },
      { at: 3, price: null },
      { at: 4, price: 152 },
    ]
    expect(stationPoints(changes, medians, 4).map((p) => p.at)).toEqual([2, 4])
    expect(stationPoints(changes, medians, 2).map((p) => p.at)).toEqual([2])
  })
})

describe('priceSteps', () => {
  it('opens on the price already posted and runs to the last check', () => {
    const changes = [
      { at: 10, price: 150 },
      { at: 30, price: 155 },
      { at: 40, price: 148 },
    ]
    expect(priceSteps(changes, 20, 50)).toEqual([
      { at: 20, until: 30, price: 150 },
      { at: 30, until: 40, price: 155 },
      { at: 40, until: 50, price: 148 },
    ])
  })

  it('joins changes that only concerned another fuel', () => {
    const changes = [
      { at: 10, price: 150 },
      { at: 20, price: 150 },
      { at: 30, price: 151 },
    ]
    expect(priceSteps(changes, 0, 40)).toEqual([
      { at: 10, until: 30, price: 150 },
      { at: 30, until: 40, price: 151 },
    ])
  })

  it('shows a price that changed at the very last check', () => {
    const changes = [
      { at: 10, price: 150 },
      { at: 40, price: 151 },
    ]
    expect(priceSteps(changes, 0, 40).at(-1)).toEqual({
      at: 40,
      until: 40,
      price: 151,
    })
  })

  it('is empty for a fuel the station never sold', () => {
    expect(priceSteps([{ at: 10, price: null }], 0, 40)).toEqual([])
    expect(priceSteps([], 0, 40)).toEqual([])
  })
})

describe('stepStanding', () => {
  it('compares with the price at the same hour on earlier days', () => {
    // Dear by day, cheap by night; the last check is during the seventh day.
    const changes = Array.from({ length: 13 }, (_, i) => ({
      at: MONDAY + i * (DAY / 2),
      price: i === 12 ? 160 : i % 2 ? 140 : 170,
    }))
    const steps = priceSteps(changes, 0, MONDAY + 6 * DAY + 3600)
    expect(stepStanding(steps)).toMatchObject({
      latest: { at: MONDAY + 6 * DAY + 3600, price: 160 },
      first: { at: MONDAY + 3600, price: 170 },
      higher: 6,
      total: 6,
      level: 'low',
    })
  })

  it('handles no prices', () => {
    expect(stepStanding([])).toBeNull()
  })
})

describe('noons', () => {
  it('lists the days between two times', () => {
    expect(noons(MONDAY, MONDAY + 2 * DAY)).toEqual([
      MONDAY + 2 * 3600,
      MONDAY + 2 * 3600 + DAY,
    ])
  })
})
