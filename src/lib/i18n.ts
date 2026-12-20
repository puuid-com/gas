import { formatCents, formatDollars, formatNumber, formatPrice } from './format'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { Fuel, Station } from './stations'

/** Expand the abbreviated price comparison for screen readers. */
export function describeMedianGap(delta: number) {
  if (delta === 0) return m.at_median()
  const value = formatCents(delta, getLocale())
  return delta < 0 ? m.below_median({ value }) : m.above_median({ value })
}

export function fuelLabel(fuel: Fuel) {
  switch (fuel) {
    case 'regular':
      return m.fuel_regular()
    case 'super':
      return m.fuel_super()
    case 'diesel':
      return m.fuel_diesel()
  }
}

/** Brand reads better than numbered-company names ("9196-9261 Québec inc."). */
export function stationTitle(s: Station) {
  return s.brand ?? s.name
}

export function stationSubtitle(s: Station) {
  return s.brand && s.name !== s.brand ? s.name : null
}

export const formatCount = (count: number) => formatNumber(count, getLocale())

/** A price in ¢/L, or a dash when there is none. */
export const price = (cents: number | null) =>
  cents == null ? '—' : formatPrice(cents, getLocale())

export const cents = (amount: number) => formatCents(amount, getLocale())

const TANK_LITRES = 50

/** What a difference in ¢/L comes to on a fill-up. */
export const tankDollars = (difference: number) =>
  m.history_tank({
    amount: formatDollars(
      (Math.abs(difference) * TANK_LITRES) / 100,
      getLocale(),
    ),
  })

/** "1 station" / "2 462 stations", with locale plural rules and grouping. */
export function stationsCount(count: number) {
  const locale = getLocale()
  const formatted = formatNumber(count, locale)
  return new Intl.PluralRules(locale).select(count) === 'one'
    ? m.stations_count_one({ count: formatted })
    : m.stations_count({ count: formatted })
}
