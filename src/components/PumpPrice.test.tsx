import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ColumnMove, MedianGap, PriceMove, PumpPrice } from './PumpPrice'
import { Button } from '#/components/ui/button'
import { formatCents, formatPrice, mapPrice } from '#/lib/format'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'

/** What the page shows is matched with plain spaces. */
const plain = (text: string) => text.replaceAll('\u00a0', ' ')
const amount = plain(formatCents(4, getLocale()))

describe('pump prices', () => {
  it('keeps zero tenths and carries rounding into the whole price on map labels', () => {
    expect(mapPrice(150)).toBe('150⁰')
    expect(mapPrice(149.9)).toBe('149⁹')
    expect(mapPrice(149.99)).toBe('150⁰')
  })

  it('reads the decimal and unit once', () => {
    render(
      <Button>
        <PumpPrice price={149.9} />
      </Button>,
    )
    expect(screen.getByRole('button')).toHaveAccessibleName(
      `${formatPrice(149.9, getLocale())} ¢/L`,
    )
    expect(screen.getByText('149')).toBeVisible()
    expect(screen.getByText('9')).toBeVisible()
  })

  it('compares in words, and spells them out when read aloud', () => {
    const { rerender } = render(<MedianGap price={157.9} median={153.9} />)
    expect(screen.getByText(m.gap_more({ amount }))).toBeVisible()
    expect(
      screen.getByText(m.above_median({ value: amount })),
    ).toBeInTheDocument()
    rerender(<MedianGap price={149.9} median={153.9} />)
    expect(screen.getByText(m.gap_less({ amount }))).toBeVisible()
    rerender(<MedianGap price={153.9} median={153.9} />)
    expect(screen.getByText(m.gap_same())).toBeVisible()
    expect(screen.getByText(m.at_median())).toBeInTheDocument()
  })

  it('says which way a price went, not only with an arrow', () => {
    const { container, rerender } = render(<PriceMove change={-4} />)
    const text = () => plain(container.textContent)
    expect(text()).toBe(m.history_cut() + amount)
    rerender(<PriceMove change={4} />)
    expect(text()).toBe(m.history_raised() + amount)
    rerender(<PriceMove change={0} />)
    expect(text()).toBe(m.stats_no_change())
  })

  it('leaves the unit to the heading in a column', () => {
    const { container, rerender } = render(<ColumnMove change={-4} />)
    expect(container).toHaveTextContent(
      m.history_cut() + formatPrice(4, getLocale()),
    )
    rerender(<ColumnMove change={null} />)
    expect(container).toHaveTextContent('—')
  })
})
