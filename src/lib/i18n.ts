import {
  formatCents,
  formatDollars,
  formatHour,
  formatNumber,
  formatPrice,
  isOne,
} from './format'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { GeoStatus } from '#/stores/location'
import type { PriceRange } from './pricing'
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

type Located = Pick<Station, 'address' | 'city'>

export const streetOf = (s: Located) => s.address.split(',')[0]

/** Its town first, in a list that covers more than one. */
export const townAndStreet = (s: Located) =>
  s.city ? `${s.city}, ${streetOf(s)}` : s.address

/** As written on an envelope: the feed has some towns in capitals. */
export const addressOf = (s: Located) =>
  s.city ? `${streetOf(s)}, ${s.city}` : s.address

/** Why we don't know where someone is. */
export const GEO_MESSAGES: Partial<Record<GeoStatus, () => string>> = {
  denied: m.geo_denied,
  unavailable: m.geo_unavailable,
  timeout: m.geo_timeout,
  unsupported: m.geo_unsupported,
}

export const formatCount = (count: number) => formatNumber(count, getLocale())

/** A price in ¢/L, or a dash when there is none. */
export const price = (cents: number | null) =>
  cents == null ? '—' : formatPrice(cents, getLocale())

export const cents = (amount: number) => formatCents(amount, getLocale())

/** "22 h", "midi" (fr) / "10 p.m.", "noon" (en): the hour as people say it. */
export const hourName = (hour: number) =>
  hour % 24 === 0
    ? m.hour_midnight()
    : hour === 12
      ? m.hour_noon()
      : formatHour(hour, getLocale())

/** "de 17 h à minuit", or "vers 22 h" when it's a single hour. */
export const hoursText = ({ from, to }: { from: number; to: number }) =>
  from === to
    ? m.hours_around({ hour: hourName(from) })
    : m.hours_range({ from: hourName(from), to: hourName(to) })

/** Litres in a typical fill-up, to turn cents per litre into dollars. */
const TANK_LITRES = 50

/** "à Québec", "au Bic", "aux Cèdres" (fr) / "in Québec" (en). */
export const inTown = (name: string) =>
  getLocale() === 'fr'
    ? `à ${name}`.replace(/^à Les /, 'aux ').replace(/^à Le /, 'au ')
    : `in ${name}`

/** The same difference on a whole tank, in the dollars people think in. */
export function tankSaving(difference: number) {
  const dollars = (Math.abs(difference) * TANK_LITRES) / 100
  return formatDollars(dollars, getLocale(), dollars >= 1)
}

/** How a price compares with the one beside it, seen from here. */
export function hereText(gap: number) {
  if (gap === 0) return m.stats_here_same()
  return (gap < 0 ? m.stats_here_less : m.stats_here_more)({
    amount: cents(gap),
  })
}

/** "1 station" / "2 462 stations", with locale plural rules and grouping. */
export const stationsCount = (count: number) =>
  (isOne(count, getLocale()) ? m.stations_count_one : m.stations_count)({
    count: formatCount(count),
  })

/** "1 jour" / "8 jours". */
export const daysCount = (count: number) =>
  (isOne(count, getLocale()) ? m.days_count_one : m.days_count)({
    count: formatCount(count),
  })

/** "71 stations, de 149,9 à 165,4" */
export function listSummary({
  candidates,
  range,
}: {
  candidates: ReadonlyArray<unknown>
  range: PriceRange | null
}) {
  const count = stationsCount(candidates.length)
  if (!range) return count
  const [low, high] = [price(range.min), price(range.max)]
  return low === high
    ? m.list_at({ count, price: low })
    : m.list_range({ count, low, high })
}
