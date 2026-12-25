import { render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WeekRoad } from './WeekRoad'
import { stopsOf } from './week-stops'
import { DAY } from '#/lib/history'
import { price } from '#/lib/i18n'
import { fuelToday } from '#/lib/today'
import { m } from '#/paraglide/messages'

/** 10 AM in Quebec, a day apart; null for a day without a reading. */
const week = (...prices: Array<number | null>) =>
  fuelToday(
    prices.flatMap((cents, i) =>
      cents == null
        ? []
        : [{ at: 1795528800 + i * DAY, price: cents, reference: null }],
    ),
  )!

it('goes up with the price, and down with it', () => {
  const stops = stopsOf(week(140, 150, 145).week)
  expect(stops.map((s) => s.x)).toEqual([0, 50, 100])
  expect(stops.map((s) => s.y)).toEqual([100, 0, 50])
})

it('stays level when the price hardly moves', () => {
  expect(stopsOf(week(140, 140, 140).week).map((s) => s.y)).toEqual([
    50, 50, 50,
  ])
  const [from, to] = stopsOf(week(140, 141).week).map((s) => s.y)
  expect(from - to).toBe(20)
})

it('skips a day without a price, but keeps its place', () => {
  const stops = stopsOf(week(140, null, null, 146).week)
  expect(stops.map((s) => s.price)).toEqual([140, 146])
  expect(stops.map((s) => s.x)).toEqual([0, 100])
})

it('puts a first day at the end of the road', () => {
  expect(stopsOf(week(140).week)).toMatchObject([
    { x: 100, y: 50, today: true },
  ])
})

it('lists the days in order, today last', () => {
  render(<WeekRoad fuel={week(140.9, 150.9)} mood="usual" />)
  const days = within(
    screen.getByRole('list', { name: m.week_title() }),
  ).getAllByRole('listitem')
  expect(days).toHaveLength(2)
  expect(days[0]).toHaveTextContent(price(140.9))
  expect(days[1]).toHaveTextContent(m.history_today())
})

it('is only a road until there are prices', () => {
  render(<WeekRoad mood="usual" />)
  expect(screen.queryByRole('list')).toBeNull()
})
