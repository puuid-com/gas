import { describe, expect, it } from 'vitest'
import { DAY } from './history'
import { adviceFor, fuelToday } from './today'
import type { FuelToday } from './today'

/** 10 AM in Quebec. */
const START = Date.UTC(2026, 10, 16, 15) / 1000

const withSwing = (swing: Partial<FuelToday['swing']>) =>
  ({ swing: { cheap: 20, cents: 6, reliable: true, ...swing } }) as FuelToday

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

describe('adviceFor', () => {
  it('says to wait for a cheaper hour, only later the same day', () => {
    const fuel = withSwing({})
    expect(adviceFor(fuel, 9)).toEqual({ kind: 'wait', hour: 20, cents: 6 })
    expect(adviceFor(fuel, 19)).toEqual({ kind: 'cheapest-hour', hour: 20 })
    expect(adviceFor(fuel, 21)).toEqual({ kind: 'cheapest-hour', hour: 20 })
    expect(adviceFor(fuel, 23)).toEqual({ kind: 'plain' })
  })

  it('promises nothing the past days do not back up', () => {
    expect(adviceFor(withSwing({ reliable: false }), 9).kind).toBe('plain')
    expect(adviceFor({ swing: null } as FuelToday, 9).kind).toBe('plain')
  })
})
