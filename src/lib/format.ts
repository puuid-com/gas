const numberFormats = new Map<string, Intl.NumberFormat>()

function numberFormat(
  locale: string,
  key: string,
  options?: Intl.NumberFormatOptions,
) {
  const id = `${locale}|${key}`
  let f = numberFormats.get(id)
  if (!f) {
    f = new Intl.NumberFormat(locale, options)
    numberFormats.set(id, f)
  }
  return f
}

/** 1384 → "1,384" (en) / "1 384" (fr). */
export const formatNumber = (value: number, locale: string) =>
  numberFormat(locale, 'number').format(value)

/** 1384 → "1.4K" (en) / "1,4 k" (fr), for chart axes. */
export const formatCompact = (value: number, locale: string) =>
  numberFormat(locale, 'compact', { notation: 'compact' }).format(value)

/** 189.9 → "189,9" (fr) / "189.9" (en). Prices are cents per litre. */
export const formatPrice = (cents: number, locale: string) =>
  numberFormat(locale, 'price', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(cents)

/** MapLibre renders the entire price as one collision-aware label. */
export function mapPrice(cents: number) {
  const digits = Math.round(cents * 10)
  return `${Math.floor(digits / 10)}${'⁰¹²³⁴⁵⁶⁷⁸⁹'[digits % 10]}`
}

/** Unsigned cents with unit, e.g. "6,0 ¢" / "6.0¢". */
export function formatCents(cents: number, locale: string) {
  const value = formatPrice(Math.abs(cents), locale)
  return locale.startsWith('fr') ? `${value} ¢` : `${value}¢`
}

const UNITS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
]

export function formatRelative(date: Date, locale: string, now = Date.now()) {
  const diff = date.getTime() - now
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' })
  for (const [unit, ms] of UNITS) {
    if (Math.abs(diff) >= ms || unit === 'minute') {
      return rtf.format(Math.round(diff / ms), unit)
    }
  }
  return rtf.format(0, 'minute')
}

/** 205 → "3 h 25" (fr) / "3 h 25 min" (en); under an hour, "45 min". */
export function formatDuration(minutes: number, locale: string) {
  const total = Math.max(1, Math.round(minutes))
  const h = Math.floor(total / 60)
  const min = total % 60
  if (h === 0) return `${min} min`
  if (locale.startsWith('fr')) return `${h} h ${String(min).padStart(2, '0')}`
  return min ? `${h} h ${min} min` : `${h} h`
}

/** 4.5 → "$4.50" (en) / "4,50 $" (fr). */
export function formatDollars(amount: number, locale: string) {
  return numberFormat(locale, 'dollars', {
    style: 'currency',
    currency: 'CAD',
    currencyDisplay: 'narrowSymbol',
  }).format(amount)
}

/** Quebec's clock, so the server and every browser agree on dates. */
const TIME_ZONE = 'America/Toronto'
const dateFormats = new Map<string, Intl.DateTimeFormat>()

function dateFormat(
  locale: string,
  key: string,
  options: Intl.DateTimeFormatOptions,
) {
  const id = `${locale}|${key}`
  let f = dateFormats.get(id)
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { timeZone: TIME_ZONE, ...options })
    dateFormats.set(id, f)
  }
  return f
}

/** Unix seconds → "17 nov." (fr) / "Nov 17" (en); adds the year when it isn't this one. */
export function formatDay(seconds: number, locale: string, now = Date.now()) {
  const date = new Date(seconds * 1000)
  const thisYear =
    dateFormat(locale, 'y', { year: 'numeric' }).format(date) ===
    dateFormat(locale, 'y', { year: 'numeric' }).format(now)
  return dateFormat(locale, thisYear ? 'md' : 'ymd', {
    month: 'short',
    day: 'numeric',
    ...(thisYear ? {} : { year: 'numeric' }),
  }).format(date)
}

/** Canada writes "6 p.m.", not "6 PM". */
const hourLocale = (locale: string) => (locale === 'en' ? 'en-CA' : locale)

/** "09 h" → "9 h", as Quebec writes it, kept on one line. */
const tidyHour = (text: string) =>
  text.replace(/\b0(?=\d)/, '').replace(/ (?=\S+$)/, '\u00a0')

/** Unix seconds → "17 nov., 18 h" (fr) / "Nov 17, 6 p.m." (en). */
export function formatDayTime(seconds: number, locale: string) {
  return tidyHour(
    dateFormat(hourLocale(locale), 'mdh', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
    }).format(new Date(seconds * 1000)),
  )
}

/** An hour of the day: 18 → "18 h" (fr) / "6 p.m." (en). */
export function formatHour(hour: number, locale: string) {
  return tidyHour(
    dateFormat(hourLocale(locale), 'h', {
      hour: 'numeric',
      timeZone: 'UTC',
    }).format(Date.UTC(1970, 0, 1, hour)),
  )
}

/** 0 → "Monday" / "lundi", 6 → "Sunday"; short for column headings. */
export function formatWeekday(
  weekday: number,
  locale: string,
  width: 'short' | 'long' = 'long',
) {
  // 5 January 1970 was a Monday.
  return dateFormat(locale, `weekday-${width}`, { weekday: width }).format(
    Date.UTC(1970, 0, 5 + weekday, 17),
  )
}

/** Signed cents with unit, e.g. "+2,3 ¢" / "−1.0¢". */
export function formatSignedCents(cents: number, locale: string) {
  if (Math.abs(cents) < 0.05) return formatCents(0, locale)
  return `${cents > 0 ? '+' : '−'}${formatCents(cents, locale)}`
}
