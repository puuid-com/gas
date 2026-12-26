import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { WeekRoad } from './WeekRoad'
import { roadThrough, stopsOf } from './week-stops'
import { DAY } from '#/lib/history'
import { cents, hourName, price } from '#/lib/i18n'
import { fuelToday } from '#/lib/today'
import { m } from '#/paraglide/messages'

/** 10 AM in Quebec, a day apart; null for a day without a reading. */
const week = (...prices: Array<number | null>) =>
  fuelToday(
    prices.flatMap((cost, i) =>
      cost == null
        ? []
        : [{ at: 1795528800 + i * DAY, price: cost, reference: null }],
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
  render(<WeekRoad hour={10} fuel={week(140.9, 150.9)} mood="usual" />)
  const days = within(
    screen.getByRole('list', { name: m.week_title({ hour: hourName(10) }) }),
  ).getAllByRole('listitem')
  expect(days).toHaveLength(2)
  expect(days[0]).toHaveTextContent(price(140.9))
  expect(days[1]).toHaveTextContent(m.history_today())
})

it('says what kind of price is on the sign, and the lowest one', () => {
  render(<WeekRoad hour={10} fuel={week(155.9)} lowest={143.9} mood="usual" />)
  const sign = screen.getByRole('button')
  expect(sign).toHaveTextContent(m.sign_typical())
  expect(sign).toHaveTextContent(m.sign_lowest({ price: price(143.9) }))
})

it('marks every day, even today, with the colour of its price', () => {
  render(
    <WeekRoad
      hour={10}
      fuel={week(140, 142, 145, 150, 155, 158, 160)}
      mood="high"
    />,
  )
  const colours = screen
    .getAllByRole('button')
    .map(
      (day) =>
        day.querySelector<HTMLElement>('[aria-hidden][style*="--tier"]')?.style
          .background,
    )
  expect(colours).toHaveLength(7)
  expect(colours[0]).toBe('var(--tier-0)')
  expect(colours[3]).toBe('var(--tier-2)')
  expect(colours[6]).toBe('var(--tier-4)')
})

it('sends the cars down the road it paints', () => {
  const { paint, drive } = roadThrough([
    { x: 0, y: 100 },
    { x: 100, y: 0 },
  ])
  expect(paint).toBe('M-300 100H0C50 100 50 0 100 0H400')
  expect(drive).toBe(
    'shape(from calc(50cqw - 50vw - 6rem) 100cqh, line to 0cqw 100cqh, curve to 100cqw 0cqh with 50cqw 100cqh / 50cqw 0cqh, line to calc(50cqw + 50vw + 6rem) 0cqh)',
  )
})

it('opens a day, and says how it compares with today', () => {
  render(<WeekRoad hour={10} fuel={week(140.9, 150.9)} mood="usual" />)
  const [before, today] = screen.getAllByRole('button')
  fireEvent.click(before)
  expect(screen.getByRole('dialog').textContent).toContain(
    m.day_less({ amount: cents(10) }),
  )
  expect(screen.getByRole('dialog')).toHaveTextContent(m.day_flat())
  fireEvent.click(before)
  fireEvent.click(today)
  expect(
    screen.getByRole('dialog', { name: m.history_today() }),
  ).toHaveTextContent(m.day_flat_today())
})

it('is only a road until there are prices', () => {
  render(<WeekRoad hour={10} mood="usual" />)
  expect(screen.queryByRole('list')).toBeNull()
})
