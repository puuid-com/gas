import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { PriceBoard } from './PriceBoard'
import { fuelLabel, price } from '#/lib/i18n'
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
