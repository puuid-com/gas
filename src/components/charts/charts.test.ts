import { describe, expect, it } from 'vitest'
import { dateMarks, middleOf } from './days'
import { band, curve, runs, steps } from './paths'
import { changeScale, countScale, priceScale } from './scale'
import { DAY } from '#/lib/history'
import type { XY } from './paths'

describe('curve', () => {
  /** Every y a path goes through or is pulled towards. */
  const heights = (path: string) =>
    [...path.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => Number(m[2]))

  it('never goes past the prices it joins', () => {
    const points: Array<XY> = [
      [0, 10],
      [1, 10],
      [2, 40],
      [3, 40],
      [4, 25],
    ]
    const ys = heights(curve(points))
    expect(Math.min(...ys)).toBe(10)
    expect(Math.max(...ys)).toBe(40)
  })

  it('draws what little there is', () => {
    expect(curve([])).toBe('')
    expect(curve([[1, 2]])).toBe('M1.00 2.00')
    expect(band([], [])).toBe('')
  })
})

describe('steps', () => {
  it('holds a price until the next one', () => {
    expect(
      steps([
        [0, 5],
        [10, 8],
      ]),
    ).toBe('M0.00 5.00H10.00V8.00')
  })
})

describe('runs', () => {
  it('breaks a line where there is nothing', () => {
    expect(runs([null, 1, 2, null, null, 3])).toEqual([[1, 2], [3]])
    expect(runs([null])).toEqual([])
  })
})

describe('scales', () => {
  it('hold every value, between few round numbers', () => {
    const scale = priceScale([141.9, 163.9])
    expect(scale.min).toBeLessThanOrEqual(141.9)
    expect(scale.max).toBeGreaterThanOrEqual(163.9)
    expect(scale.ticks.length).toBeLessThanOrEqual(6)
    expect(scale.ticks.at(-1)).toBe(scale.max)
  })

  it('always show zero for moves and counts', () => {
    for (const scale of [changeScale([3, 7]), countScale([12])]) {
      expect(scale.min).toBeLessThanOrEqual(0)
      expect(scale.max).toBeGreaterThan(0)
    }
    expect(changeScale([4]).format(4)).toBe('+4')
    expect(changeScale([4]).format(-4)).toBe('−4')
  })
})

describe('dateMarks', () => {
  const days = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      at: Date.UTC(2026, 0, 1, 17) / 1000 + i * DAY,
    }))

  it('fits on a phone and always dates the latest day', () => {
    for (const count of [1, 7, 30, 90]) {
      const marks = dateMarks(days(count))
      expect(marks.length).toBeLessThanOrEqual(5)
      expect(marks.at(-1)?.x).toBe(middleOf(count - 1, count))
    }
  })

  it('names the months of a year', () => {
    const marks = dateMarks(days(365))
    expect(marks.length).toBeLessThanOrEqual(5)
    expect(marks.every((mark) => !/\d/.test(mark.label))).toBe(true)
  })
})
