import { describe, expect, it } from 'vitest'
import { DAY } from './history'
import {
  changeOver,
  clock,
  dailyPrices,
  dailySwing,
  dropUntil,
  hourlyPrices,
  levelOf,
  pointsAt,
  priceJumps,
  priceMoves,
  priceSpread,
  priceStanding,
  priceTicks,
  summarizeRegions,
  weekPattern,
  weeklyPrices,
} from './price-patterns'

/** Midnight in Quebec, at the start of Monday 16 November 2026. */
const MONDAY = Date.UTC(2026, 10, 16, 5) / 1000
const HOUR = 3600

/** One price an hour from that Monday, by day number and hour. */
const hourly = (
  days: number,
  price: (day: number, hour: number) => number,
  reference: number | null = null,
) =>
  Array.from({ length: days * 24 }, (_, i) => ({
    at: MONDAY + i * HOUR,
    price: price(Math.floor(i / 24), i % 24),
    reference,
  }))

/** As prices were checked before: at 10 AM and 10 PM only. */
const twiceDaily = (...args: Parameters<typeof hourly>) =>
  hourly(...args).filter((_, i) => i % 24 === 10 || i % 24 === 22)

describe('clock', () => {
  it('follows Quebec through both clock changes', () => {
    const hour = (iso: string) => clock(Date.parse(iso) / 1000).hour
    expect(hour('2026-07-15T14:00:00Z')).toBe(10)
    expect(hour('2026-11-18T15:00:00Z')).toBe(10)
    // 1 a.m. twice on November 1, then no 2 a.m. on March 14.
    expect(hour('2026-11-01T05:30:00Z')).toBe(1)
    expect(hour('2026-11-01T06:30:00Z')).toBe(1)
    expect(hour('2027-03-14T06:30:00Z')).toBe(1)
    expect(hour('2027-03-14T07:30:00Z')).toBe(3)
  })

  it('puts late evenings on the right day', () => {
    const noon = Date.UTC(2026, 10, 18, 17) / 1000
    expect(clock(Date.parse('2026-11-19T03:00:00Z') / 1000)).toEqual({
      hour: 22,
      noon,
      progress: 22 / 24,
    })
  })
})

describe('dailyPrices', () => {
  it("keeps each day's lowest, highest and average price", () => {
    const days = dailyPrices(hourly(2, (d, h) => 150 + d + (h < 12 ? 4 : 0), 1))
    expect(days).toHaveLength(2)
    expect(days[1]).toMatchObject({
      low: 151,
      high: 155,
      average: 153,
      reference: 1,
      raised: null,
    })
  })

  it('adds up the moves where they are counted', () => {
    const points = hourly(1, () => 150).map((p) => ({
      ...p,
      raised: 2,
      cut: 1,
    }))
    expect(dailyPrices(points)[0]).toMatchObject({ raised: 48, cut: 24 })
  })

  it('keeps a missed day as a hole', () => {
    const points = hourly(3, () => 160).filter((_, i) => i < 24 || i >= 48)
    expect(dailyPrices(points).map((d) => d.low)).toEqual([160, null, 160])
  })

  it('is evenly spaced when the clocks change', () => {
    const at = Date.parse('2026-10-31T14:00:00Z') / 1000
    const points = Array.from({ length: 60 }, (_, i) => ({
      at: at + i * HOUR,
      price: 160,
      reference: null,
    }))
    const days = dailyPrices(points)
    expect(days).toHaveLength(3)
    expect(days.every((d) => d.low != null)).toBe(true)
  })

  it('handles no prices', () => {
    expect(dailyPrices([])).toEqual([])
  })
})

describe('weeklyPrices', () => {
  it('groups by seven, ending on the latest day', () => {
    const days = dailyPrices(hourly(9, (d) => 150 + d))
    const weeks = weeklyPrices(days)
    expect(weeks).toHaveLength(2)
    expect(weeks[0]).toMatchObject({ at: days[0].at, low: 150, high: 151 })
    expect(weeks[1]).toMatchObject({ low: 152, high: 158, average: 155 })
  })
})

describe('priceStanding', () => {
  it('judges the latest price by the time spent at each', () => {
    const standing = priceStanding(hourly(20, (d) => 140 + d))!
    expect(standing).toMatchObject({
      level: 'high',
      min: 140,
      max: 159,
      dearer: 0,
    })
    expect(standing.levels).toEqual({ low: 145, high: 154 })
    expect(standing.cheaper).toBeCloseTo(0.95, 1)
  })

  it('counts a reading for as long as it stood', () => {
    // Twice a day at 150, then a day of hourly checks at 160: a tenth of the
    // time, though more than half of the readings.
    const points = [
      ...twiceDaily(9, () => 150),
      ...hourly(10, () => 160).slice(9 * 24),
    ]
    const standing = priceStanding(points)!
    expect(standing.cheaper).toBeGreaterThan(0.85)
    expect(standing.level).toBe('high')
  })

  it('calls the lowest price low, even after weeks of it', () => {
    const points = hourly(20, (d) => (d < 7 ? 160 : 150))
    expect(priceStanding(points)?.level).toBe('low')
  })

  it('calls a flat price usual, and a brief one high', () => {
    expect(priceStanding(hourly(20, () => 150))?.level).toBe('usual')
    const jump = hourly(20, (d, h) => (d === 19 && h > 20 ? 151 : 150))
    expect(priceStanding(jump)?.level).toBe('high')
  })

  it('says nothing from a few days', () => {
    expect(priceStanding(hourly(4, (d) => 150 + d))).toBeNull()
    expect(priceStanding([])).toBeNull()
  })

  it('dates the lowest and highest prices by their last time', () => {
    const points = hourly(20, (d) => 150 + (d % 10))
    const { minAt, maxAt, now } = priceStanding(points)!
    expect(maxAt).toBe(now.at)
    expect(minAt).toBe(points.filter((p) => p.price === 150).at(-1)?.at)
  })
})

describe('levelOf', () => {
  it('includes both limits', () => {
    const levels = { low: 150, high: 160 }
    expect([150, 150.1, 160].map((p) => levelOf(p, levels))).toEqual([
      'low',
      'usual',
      'high',
    ])
  })
})

describe('changeOver', () => {
  it('compares with the same hour once prices are hourly', () => {
    const points = hourly(3, (d, h) => 150 + d + (h < 12 ? 8 : 0))
    expect(changeOver(points, 1)).toMatchObject({ cents: 1, price: 151 })
  })

  it('takes the closest reading before that', () => {
    const points = twiceDaily(9, (d, h) => 150 + d + (h < 12 ? 8 : 0)).slice(
      0,
      -1,
    )
    const now = { at: points.at(-1)!.at - HOUR, price: 166, reference: null }
    expect(changeOver([...points.slice(0, -1), now], 7)).toMatchObject({
      price: 159,
      cents: 7,
    })
  })

  it('stays quiet before the history starts', () => {
    expect(
      changeOver(
        hourly(3, () => 150),
        7,
      ),
    ).toBeNull()
    expect(changeOver([], 1)).toBeNull()
  })
})

describe('hourlyPrices', () => {
  it('sets today beside yesterday and the usual range', () => {
    const points = hourly(10, (d, h) => 150 + d + (h < 12 ? 8 : 0))
    const hours = hourlyPrices(points.slice(0, -10))
    expect(hours[9]).toEqual({
      hour: 9,
      usual: [159, 165],
      yesterday: 166,
      today: 167,
    })
    expect(hours[20]).toMatchObject({ yesterday: 158, today: null })
  })

  it('knows only the hours that were checked', () => {
    const hours = hourlyPrices(twiceDaily(10, () => 150))
    expect(hours.filter((h) => h.usual).map((h) => h.hour)).toEqual([10, 22])
  })
})

describe('dailySwing', () => {
  it('finds the cheap and dear hours of falling prices', () => {
    const swing = dailySwing(
      hourly(15, (d, h) => 180 - d * 2 + (h < 5 || h > 20 ? -6 : 0)),
    )
    expect(swing).toMatchObject({
      // From one evening, past midnight, into the morning.
      from: 21,
      to: 4,
      cents: 6,
      lower: 14,
      total: 14,
      reliable: true,
    })
  })

  it('works from two checks a day', () => {
    expect(
      dailySwing(twiceDaily(15, (_, h) => (h === 22 ? 150 : 158))),
    ).toMatchObject({ from: 22, to: 22, cents: 8, reliable: true })
  })

  it('leaves out the hours still on their way down', () => {
    const price = (_: number, h: number) => (h === 0 || h > 16 ? 146 : 158)
    const slow = hourly(15, (d, h) => (h > 12 && h < 17 ? 152 : price(d, h)))
    expect(dailySwing(slow)).toMatchObject({ from: 17, to: 0, cents: 12 })
  })

  it('promises nothing from a flat day or one good evening', () => {
    expect(dailySwing(hourly(15, () => 150))?.reliable).toBe(false)
    const once = twiceDaily(15, (d, h) => (h === 22 && d === 3 ? 140 : 150))
    expect(dailySwing(once)?.reliable).toBe(false)
    expect(dailySwing([])).toBeNull()
  })
})

describe('dropUntil', () => {
  /** Up at 1 AM, down at noon, then again at 5 PM until midnight. */
  const price = (_: number, h: number) =>
    h === 0 || h >= 17 ? 146 : h >= 12 ? 150 : 158
  const until = (hour: number, days = 15) =>
    hourly(days, price).slice(0, hour - 23 || undefined)

  it('counts from the time of day it is', () => {
    expect(dropUntil(until(9), 17)).toBe(12)
    expect(dropUntil(until(14), 17)).toBe(4)
  })

  it('goes on to the midnight that comes next', () => {
    expect(dropUntil(until(9), 0)).toBe(12)
  })

  it('says nothing without a drop, or without enough days', () => {
    expect(dropUntil(until(18), 20)).toBeNull()
    expect(dropUntil(until(9, 4), 17)).toBeNull()
    expect(dropUntil([], 17)).toBeNull()
  })
})

describe('priceJumps', () => {
  it('finds each jump and the slide after it', () => {
    // Down a cent a day, up nine every ten days.
    const days = dailyPrices(hourly(25, (d) => 160 - (d % 10)))
    const jumps = priceJumps(days)
    expect(jumps.map((j) => j.rise)).toEqual([9, 9])
    expect(jumps[0]).toMatchObject({ at: days[10].at })
    expect(jumps[0].slide).toEqual([0, -1, -2, -3, -4, -5, -6, -7, -8, -9])
    expect(jumps[1].slide).toHaveLength(5)
  })

  it('counts a rise over two days once, and ignores small ones', () => {
    const prices = [150, 150, 154, 158, 157, 159, 157]
    const jumps = priceJumps(dailyPrices(hourly(7, (d) => prices[d])))
    expect(jumps).toHaveLength(1)
    expect(jumps[0]).toMatchObject({ rise: 8, slide: [0, -1, 1, -1] })
  })
})

describe('weekPattern', () => {
  const price = (d: number, h: number) =>
    180 - d * 0.5 - (h >= 12 ? 4 : 0) - (d % 7 === 2 ? 5 : 0)

  it('finds the weekly low in prices that fall all month', () => {
    const pattern = weekPattern(hourly(35, price))!
    expect(pattern).toHaveLength(7 * 8)
    const best = pattern.reduce((a, b) => (b.average < a.average ? b : a))
    expect(best.weekday).toBe(2)
    expect(best.hour).toBeGreaterThanOrEqual(12)
    expect(best.below).toBe(best.weeks)
    const monday = pattern.find((c) => c.weekday === 0 && c.hour === 12)!
    const sunday = pattern.find((c) => c.weekday === 6 && c.hour === 12)!
    expect(monday.average).toBeCloseTo(sunday.average, 0)
  })

  it('shows only the parts of the day that were checked', () => {
    const pattern = weekPattern(twiceDaily(35, price))!
    expect([...new Set(pattern.map((c) => c.hour))]).toEqual([9, 21])
  })

  it('waits for two weeks of every weekday', () => {
    expect(weekPattern(hourly(13, () => 160))).toBeNull()
    expect(weekPattern([])).toBeNull()
  })
})

describe('priceMoves', () => {
  it('lists each price once, with its change', () => {
    const points = hourly(1, (_, h) => (h < 5 ? 150 : h < 9 ? 158 : 157))
    expect(priceMoves(points)).toEqual([
      { at: MONDAY, price: 150, cents: null },
      { at: MONDAY + 5 * HOUR, price: 158, cents: 8 },
      { at: MONDAY + 9 * HOUR, price: 157, cents: -1 },
    ])
  })
})

describe('priceTicks', () => {
  it('covers the numbers with round values', () => {
    expect(priceTicks([151.2, 158.9])).toEqual([150, 152, 154, 156, 158, 160])
    expect(priceTicks([0, 1421])).toEqual([0, 500, 1000, 1500])
    expect(priceTicks([160])).toEqual([160, 161])
  })
})

describe('priceSpread', () => {
  it('counts stations at each price and leaves outliers out', () => {
    const prices = Array.from({ length: 199 }, (_, i) => 150.9 + (i % 10))
    const spread = priceSpread([...prices, 239.9])
    expect(spread.bins).toHaveLength(10)
    expect(spread.step).toBe(1)
    expect(spread.outside).toBe(1)
    expect(spread.max).toBe(239.9)
    expect(spread.cheapCount).toBe(40)
  })

  it('widens the bars when prices are far apart', () => {
    const prices = Array.from({ length: 100 }, (_, i) => 200.9 + i)
    const { step, bins } = priceSpread(prices)
    expect(step).toBe(5)
    expect(bins.reduce((sum, b) => sum + b.count, 0)).toBe(100)
  })
})

describe('summarizeRegions', () => {
  const rows = (region: string, prices: Array<number>) =>
    prices.map((median, i) => ({
      region,
      at: MONDAY + i * DAY,
      count: 5,
      median,
    }))

  it('gives each region its moves and trend, cheapest first', () => {
    const now = MONDAY + 8 * DAY
    const regions = summarizeRegions(
      [
        ...rows('A', [160, 161, 162, 163, 164, 165, 166, 167, 168]),
        ...rows('B', [170, 170, 170, 170, 170, 170, 170, 170, 150]),
        ...rows('Gone', [140, 140]),
      ],
      now,
    )
    expect(regions.map((r) => r.region)).toEqual(['B', 'A'])
    expect(regions[0]).toMatchObject({ median: 150, day: -20, week: -20 })
    expect(regions[1]).toMatchObject({ day: 1, week: 7, month: null })
    expect(regions[1].trend).toHaveLength(9)
  })
})

describe('pointsAt', () => {
  const checks = [0, 1, 2, 3].map((at) => ({ at, median: 160 + at }))

  it('holds a price until the next change', () => {
    const changes = [
      { at: -5, price: 150 },
      { at: 2, price: 155 },
    ]
    expect(pointsAt(changes, checks, 3).map((p) => p.price)).toEqual([
      150, 150, 155, 155,
    ])
  })

  it('stops when the fuel or the place is gone', () => {
    const changes = [
      { at: 0, price: 150 },
      { at: 1, price: null },
      { at: 2, price: 152 },
    ]
    expect(pointsAt(changes, checks, 2)).toEqual([
      { at: 0, price: 150, reference: 160 },
      { at: 2, price: 152, reference: 162 },
    ])
  })
})
