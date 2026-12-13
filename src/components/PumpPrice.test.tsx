import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MedianGap, PriceSign } from './PumpPrice'
import { Button } from '#/components/ui/button'
import { formatPrice, formatSignedCents, mapPrice } from '#/lib/format'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'

describe('pump prices', () => {
  it('keeps zero tenths and carries rounding into the whole price on map labels', () => {
    expect(mapPrice(150)).toBe('150⁰')
    expect(mapPrice(149.9)).toBe('149⁹')
    expect(mapPrice(149.99)).toBe('150⁰')
  })

  it('reads the decimal and unit once, even on a compact map sign', () => {
    render(
      <Button>
        <PriceSign price={149.9} compact />
      </Button>,
    )
    expect(screen.getByRole('button')).toHaveAccessibleName(
      `${formatPrice(149.9, getLocale())} ¢/L`,
    )
    expect(screen.getByText('149')).toBeVisible()
    expect(screen.getByText('9')).toBeVisible()
  })

  it('compares with the displayed median, and drops the comparison for an old price', () => {
    const { rerender } = render(<PriceSign price={149.9} median={153.9} />)
    expect(
      screen.getByText(
        `${formatSignedCents(-4, getLocale())} ${m.vs_median()}`,
      ),
    ).toBeVisible()
    rerender(<PriceSign price={149.9} median={153.9} stale />)
    expect(screen.queryByText(/vs /)).toBeNull()
  })

  it('puts both signs on the same scale and centers a tie', () => {
    const { container, rerender } = render(
      <MedianGap price={149.9} median={153.9} extent={8} />,
    )
    const bar = () => container.querySelector('[style]')
    expect(bar()).toHaveStyle({ width: '25%', left: '25%' })
    rerender(<MedianGap price={157.9} median={153.9} extent={8} />)
    expect(bar()).toHaveStyle({ width: '25%', left: '50%' })
    rerender(<MedianGap price={153.9} median={153.9} extent={0} />)
    expect(bar()).toHaveStyle({ width: '0%', left: '50%' })
    expect(screen.getByText(m.at_median())).toBeInTheDocument()
  })
})
