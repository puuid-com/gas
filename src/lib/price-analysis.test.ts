import { describe, expect, it } from 'vitest'
import { DAY } from './history'
import {
  analyzeDays,
  checksCsv,
  dailyCsv,
  dailyHistogram,
} from './price-analysis'
import { dailyPrices } from './price-patterns'

// 10 p.m. Quebec time on November 15, already the next day in UTC.
const start = Date.UTC(2026, 10, 16, 3) / 1000
const reading = (
  day: number,
  price: number,
  reference: number | null = null,
) => ({
  at: start + day * DAY,
  price,
  reference,
})

describe('daily price analysis', () => {
  it('exports only the selected checks, keeping repeat prices, UTC times and missing references', () => {
    const points = [reading(-1, 148), reading(0, 150, 152), reading(0.25, 150)]
    expect(checksCsv(points, 2).split('\r\n').slice(1)).toEqual([
      '2026-11-16T03:00:00.000Z,150,152,-2',
      '2026-11-16T09:00:00.000Z,150,,',
      '',
    ])
  })

  it('weights daily means equally, not readings, and dates the actual extremes', () => {
    const days = dailyPrices([
      reading(0, 150),
      reading(2, 140),
      reading(2.04, 160),
      reading(3, 154),
      reading(4, 158),
    ])
    const stats = analyzeDays(days)!
    expect(stats).toMatchObject({
      count: 4,
      checks: 5,
      low: { price: 140, at: days[2].at },
      high: { price: 160, at: days[2].at },
      mean: 153,
      q1: 150,
      median: 152,
      q3: 155,
      comparison: null,
    })
    expect(stats.deviation).toBeCloseTo(Math.sqrt(11))
  })

  it('pairs only comparable days and keeps equal prices out of savings', () => {
    const days = dailyPrices([
      reading(0, 150.9, 151.9),
      reading(1, 149, 149),
      reading(2, 160, 155),
      reading(3, 130, 180),
      reading(3.04, 130),
    ])
    expect(analyzeDays(days)?.comparison).toEqual({
      paired: 3,
      below: 1,
      equal: 1,
      above: 1,
      mean: 4 / 3,
    })
  })

  it('handles one price and the absence of prices', () => {
    const days = dailyPrices([reading(0, 151.9)])
    expect(analyzeDays(days)).toMatchObject({
      q1: 151.9,
      median: 151.9,
      q3: 151.9,
      deviation: 0,
    })
    expect(dailyHistogram(days)).toEqual([
      { low: 151.9, high: 151.9, count: 1 },
    ])
    expect(analyzeDays([])).toBeNull()
    expect(dailyHistogram([])).toEqual([])
  })

  it('keeps ties, empty bins and the most expensive outlier', () => {
    const bins = dailyHistogram(
      dailyPrices([
        reading(0, 149.9),
        reading(1, 149.9),
        reading(3, 150),
        reading(4, 240),
      ]),
    )
    expect(bins[0]).toEqual({ low: 145, high: 149.9, count: 2 })
    expect(bins[1].count).toBe(1)
    expect(bins[2].count).toBe(0)
    expect(bins.at(-1)).toEqual({ low: 240, high: 244.9, count: 1 })
  })

  it('exports Quebec dates, empty observations and signed gaps without turning missing values into zeros', () => {
    const days = dailyPrices([
      reading(0, 149.9, 152.9),
      { ...reading(2, 151), raised: 0, cut: 4 },
    ])
    expect(dailyCsv(days).split('\r\n').slice(1)).toEqual([
      '2026-11-15,1,149.9,149.9,149.9,152.9,-3,,',
      '2026-11-16,0,,,,,,,',
      '2026-11-17,1,151,151,151,,,0,4',
      '',
    ])
  })
})
