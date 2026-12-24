import { describe, expect, it } from 'vitest'
import { formatTime } from './format'
import { DAY } from './history'
import { clock, dayStart } from './price-patterns'
import { skyOfDay, skyOver, sunAltitude, sunTimes } from './sun'

const MONTREAL = { lat: 45.5, lng: -73.57 }
const noonOf = (year: number, month: number, day: number) =>
  Date.UTC(year, month - 1, day, 17) / 1000
const CHRISTMAS_EVE = noonOf(2026, 12, 24)

/** Minutes between a moment and what the almanac says, on Quebec's clock. */
const minutesOff = (at: number, noon: number, hour: number, minute: number) =>
  Math.abs(at - dayStart(noon) - hour * 3600 - minute * 60) / 60

describe('sunTimes', () => {
  it.each([
    ['the shortest days', MONTREAL, CHRISTMAS_EVE, [7, 33], [16, 15]],
    ['the longest days', MONTREAL, noonOf(2027, 6, 21), [5, 6], [20, 47]],
  ])('matches the almanac on %s', (_, place, noon, rise, set) => {
    const times = sunTimes(noon, place)
    expect(minutesOff(times.rise, noon, rise[0], rise[1])).toBeLessThan(2)
    expect(minutesOff(times.set, noon, set[0], set[1])).toBeLessThan(2)
  })

  it('comes earlier in the east', () => {
    const gaspe = sunTimes(CHRISTMAS_EVE, { lat: 48.83, lng: -64.48 })
    expect(gaspe.set).toBeLessThan(sunTimes(CHRISTMAS_EVE, MONTREAL).set)
  })

  it('is always that day, as far north and as far east as Quebec goes', () => {
    for (const place of [
      { lat: 62.42, lng: -77.91 },
      { lat: 51.43, lng: -57.13 },
    ])
      for (let day = 0; day < 365; day += 5) {
        const noon = CHRISTMAS_EVE + day * DAY
        const { rise, set } = sunTimes(noon, place)
        expect(rise).toBeLessThan(set)
        expect(sunAltitude((rise + set) / 2, place)).toBeGreaterThan(0)
      }
  })
})

describe('skyOver', () => {
  it('goes from midnight to midnight, with a sunrise and a sunset', () => {
    const { altitudes, turns } = skyOfDay(CHRISTMAS_EVE, MONTREAL)
    expect(altitudes).toHaveLength(49)
    expect(altitudes[0]).toBeLessThan(-50)
    expect(Math.max(...altitudes)).toBeCloseTo(21.1, 0)
    expect(turns.map(Math.round)).toEqual([8, 16])
  })

  it('has every sunrise and sunset of two days, in order', () => {
    const from = dayStart(CHRISTMAS_EVE) - 12 * 3600
    const { turns } = skyOver(from, 48, MONTREAL)
    expect(turns.map(Math.round)).toEqual([4, 20, 28, 44])
  })

  it('leaves out the ones before and after', () => {
    const from = dayStart(CHRISTMAS_EVE) + 10 * 3600
    expect(skyOver(from, 4, MONTREAL).turns).toEqual([])
  })
})

it('begins days at midnight, also when the clocks change', () => {
  for (const noon of [CHRISTMAS_EVE, noonOf(2027, 6, 21)])
    expect(clock(dayStart(noon))).toMatchObject({ noon, hour: 0, progress: 0 })
  // The clocks go back during the night: the day still reads right by 3 a.m.
  const back = noonOf(2026, 11, 1)
  expect(clock(dayStart(back) + 12 * 3600)).toMatchObject({
    noon: back,
    hour: 12,
  })
})

it('writes the time as Quebec does', () => {
  const at = dayStart(CHRISTMAS_EVE) + 7 * 3600 + 33 * 60
  expect(formatTime(at, 'fr')).toBe('7\u00a0h\u00a033')
  expect(formatTime(at, 'en')).toBe('7:33\u00a0a.m.')
})
