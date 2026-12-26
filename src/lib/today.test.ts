import { describe, expect, it } from 'vitest'
import { DAY } from './history'
import { adviceFor, fuelToday } from './today'
import type { FuelToday } from './today'

/** 10 AM in Quebec. */
const START = Date.UTC(2026, 10, 16, 15) / 1000

const withSwing = (
  swing: Partial<FuelToday['swing']>,
  drop: number | null = 6,
) =>
  ({ swing: { from: 20, to: 22, reliable: true, ...swing }, drop }) as FuelToday

describe('fuelToday', () => {
  it('has nothing to say without a price', () => {
    expect(fuelToday([])).toBeUndefined()
  })

  it('gives the latest price, its moves and the past week', () => {
    const points = Array.from({ length: 10 }, (_, i) => ({
      at: START + i * DAY,
      price: 150 + i,
      reference: null,
    }))
    const today = fuelToday(points)!
    expect(today).toMatchObject({ price: 159, day: 1, sevenDays: 7 })
    expect(today.week).toHaveLength(7)
    expect(today.week.at(-1)).toMatchObject({ price: 159 })
  })

  it('keeps the prices of each day by the hour', () => {
    const { week } = fuelToday(
      [0, 3600, DAY, DAY + 7200].map((after, i) => ({
        at: START + after,
        price: 150 + i,
        reference: null,
      })),
    )!
    const known = week.map(({ hours }) =>
      hours.flatMap((price, hour) => (price == null ? [] : [[hour, price]])),
    )
    expect(week.map(({ hours }) => hours.length)).toEqual([24, 24])
    expect(known).toEqual([
      [
        [10, 150],
        [11, 151],
      ],
      [
        [10, 152],
        [12, 153],
      ],
    ])
  })
})

describe('a town that goes up at 1 AM and down in the afternoon', () => {
  const midnight = START - 10 * 3600
  // Mornings go down a cent a day, evenings stay where they are.
  const points = Array.from({ length: 10 * 24 + 10 }, (_, i) => ({
    at: midnight + i * 3600,
    price: i % 24 === 0 || i % 24 >= 17 ? 146 : 170 - Math.floor(i / 24),
    reference: null,
  }))
  const today = fuelToday(points)!

  it('says to wait for the evening', () => {
    expect(today.swing).toMatchObject({ from: 17, to: 0 })
    expect(adviceFor(today, 9)).toMatchObject({ kind: 'wait', hour: 17 })
  })

  it('compares each day at the same time as now', () => {
    expect(today.week.map((d) => d.price)).toEqual([
      166, 165, 164, 163, 162, 161, 160,
    ])
  })
})

describe('adviceFor', () => {
  it('says to wait for cheaper hours later the same day', () => {
    const fuel = withSwing({})
    expect(adviceFor(fuel, 9)).toEqual({ kind: 'wait', hour: 20, cents: 6 })
    expect(adviceFor(fuel, 20)).toEqual({ kind: 'cheapest-hour' })
    expect(adviceFor(fuel, 22)).toEqual({ kind: 'cheapest-hour' })
    expect(adviceFor(fuel, 23)).toEqual({ kind: 'plain' })
  })

  it('takes midnight for the one to come', () => {
    const midnight = withSwing({ from: 0, to: 0 })
    expect(adviceFor(midnight, 9)).toMatchObject({ kind: 'wait', hour: 0 })
    expect(adviceFor(midnight, 23)).toMatchObject({ kind: 'wait', hour: 0 })
    expect(adviceFor(midnight, 0)).toEqual({ kind: 'cheapest-hour' })
    const evening = withSwing({ from: 17, to: 0 })
    expect(adviceFor(evening, 0)).toEqual({ kind: 'cheapest-hour' })
    expect(adviceFor(evening, 1)).toMatchObject({ kind: 'wait', hour: 17 })
  })

  it('promises nothing the past days do not back up', () => {
    expect(adviceFor(withSwing({ reliable: false }), 9).kind).toBe('plain')
    expect(adviceFor(withSwing({}, null), 9).kind).toBe('plain')
    expect(adviceFor({ swing: null } as FuelToday, 9).kind).toBe('plain')
  })
})
