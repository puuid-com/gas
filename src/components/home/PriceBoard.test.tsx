import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { PriceBoard } from './PriceBoard'
import { cents, fuelLabel, price } from '#/lib/i18n'
import { fuelToday } from '#/lib/today'
import { m } from '#/paraglide/messages'

it('shows each available price in cents per litre and reads it once', () => {
  const onChange = vi.fn()
  const quote = (value: number) =>
    fuelToday([{ at: 1795528800, price: value, reference: null }])
  render(
    <PriceBoard
      fuels={{ regular: quote(149.9), super: quote(168.9) }}
      value="regular"
      onChange={onChange}
    />,
  )
  expect(screen.getByRole('group', { name: m.today_prices() })).toBeVisible()
  const [regular, premium, diesel] = screen.getAllByRole('radio')
  expect(regular).toBeChecked()
  expect(regular).toHaveAccessibleName(
    `${fuelLabel('regular')} ${price(149.9)} ¢/L`,
  )
  expect(diesel).toBeDisabled()
  expect(screen.getAllByText('¢/L')).toHaveLength(2)
  fireEvent.click(premium)
  expect(onChange).toHaveBeenCalledWith('super')
})

it('says how the chosen fuel moved since yesterday', () => {
  const day = 86_400
  const moved = (from: number, to: number) =>
    fuelToday([
      { at: 1795528800 - 2 * day, price: from, reference: null },
      { at: 1795528800, price: to, reference: null },
    ])
  const fuels = { regular: moved(151.9, 149.9), super: moved(168.9, 168.9) }
  const board = (value: 'regular' | 'super') => (
    <PriceBoard fuels={fuels} value={value} onChange={() => {}} />
  )
  const { container, rerender } = render(board('regular'))
  // Matched against text whose no-break spaces are plain ones.
  const move = `${cents(2)} ${m.today_since()}`.replace(/\s/g, ' ')
  expect(container).toHaveTextContent(move)
  rerender(board('super'))
  expect(container).toHaveTextContent(m.today_same())
  expect(container).not.toHaveTextContent(m.today_since())
})
