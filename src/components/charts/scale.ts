import { priceTicks } from '#/lib/price-patterns'
import { formatCompact, formatNumber } from '#/lib/format'
import { getLocale } from '#/paraglide/runtime'
import type { Scale } from './Plot'

/** Round numbers around the values, few enough to stay out of the way. */
function roundScale(
  values: ReadonlyArray<number>,
  format: Scale['format'],
  unit?: string,
): Scale {
  const all = priceTicks(values)
  const top = all.length - 1
  return {
    min: all[0],
    max: all[top],
    // Thinned from the top, which is the one that names the unit.
    ticks: top > 4 ? all.filter((_, i) => (top - i) % 2 === 0) : all,
    format,
    unit,
  }
}

/** French keeps a space before the sign. */
const centSign = () => (getLocale() === 'fr' ? '\u00a0¢' : '¢')

export const priceScale = (values: ReadonlyArray<number>) =>
  roundScale(values, (value) => formatNumber(value, getLocale()), centSign())

/** Moves up and down from zero, which is always on the chart. */
export const changeScale = (values: ReadonlyArray<number>) =>
  roundScale(
    [0, ...values],
    (value) =>
      `${value > 0 ? '+' : value < 0 ? '−' : ''}${formatNumber(Math.abs(value), getLocale())}`,
    centSign(),
  )

/** How many of something, from zero; negative ones hang below it. */
export const countScale = (values: ReadonlyArray<number>) =>
  roundScale([0, ...values], (value) =>
    formatCompact(Math.abs(value), getLocale()),
  )
