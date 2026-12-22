import { z } from 'zod'
import { DAY } from '#/lib/history'
import { FUELS } from '#/lib/stations'
import type { Station } from '#/lib/stations'

const hour = z.int().min(0).max(23)
const ids = z.array(z.string().min(1).max(256)).max(1500)
export const preferences = z.object({
  fuel: z.enum(FUELS),
  french: z.boolean(),
  sandbox: z.boolean(),
  favorites: ids,
  areas: z.array(ids).max(10),
  drop: z.boolean(),
  target: z.number().min(0).max(500),
  deal: z.boolean(),
  rising: z.boolean(),
  low: z.boolean(),
  weekly: z.boolean(),
  minimum: z.number().min(1).max(50),
  interval: z.int().min(1).max(168),
  quietStart: hour,
  quietEnd: hour,
  litres: z.int().min(1).max(300),
})
export type Preferences = z.infer<typeof preferences>
type Prices = Record<string, number>
export interface AlertState {
  prices?: Prices
  rises?: Prices
  sent?: number
  weekly?: number
  started?: number
  best?: { price: number; name: string }
}
export interface Notice {
  title: string
  body: string
  station?: string
}
const clock = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Toronto',
  hourCycle: 'h23',
  hour: '2-digit',
})

/** Each saved radius is its own market. Never pool a cottage with a commute. */
export async function evaluate(
  p: Preferences,
  old: AlertState,
  stations: Map<string, Station>,
  now: number,
  monthLow: (id: string, price: number) => Promise<boolean>,
): Promise<{ state: AlertState; notice?: Notice }> {
  const local = Number(clock.format(new Date(now * 1000)))
  const quiet =
    p.quietStart <= p.quietEnd
      ? local >= p.quietStart && local < p.quietEnd
      : local >= p.quietStart || local < p.quietEnd
  const ready = !quiet && now - (old.sent ?? 0) >= p.interval * 3600
  const prices: Prices = {}
  const rises: Prices = {}
  const state = { ...old, prices, rises, started: old.started ?? now }
  const tr = (en: string, fr: string) => (p.french ? fr : en)
  const grade = {
    regular: tr('Regular', 'Ordinaire'),
    super: tr('Premium', 'Super'),
    diesel: 'Diesel',
  }[p.fuel]
  const cents = (n: number) =>
    (p.french ? n.toFixed(1).replace('.', ',') : n.toFixed(1)) + ' ¢/L'
  const names = new Map<string, string>()
  for (const id of new Set([...p.favorites, ...p.areas.flat()])) {
    const s = stations.get(id)
    const price = s?.prices[p.fuel]
    if (!s || !price) continue
    const name = [s.brand ?? s.name, s.address].join(' · ')
    names.set(id, name)
    prices[id] = price
    if (!state.best || price < state.best.price) state.best = { name, price }
    const previous = old.prices?.[id]
    const rise = old.rises?.[id] ?? 0
    if (previous != null && price - previous >= p.minimum) rises[id] = now
    else if (previous === price && rise > now - 3600) rises[id] = rise
  }
  if (!ready || !old.prices) return { state }
  const notify = (title: string, id: string, detail = '') => ({
    state: { ...state, sent: now },
    notice: {
      title,
      body: grade + ' · ' + cents(prices[id]) + ' · ' + names.get(id) + detail,
      station: id,
    },
  })
  const sorted = Object.keys(prices).sort((a, b) => prices[a] - prices[b])
  const target = sorted.find(
    (id) =>
      p.target && prices[id] <= p.target && (old.prices?.[id] ?? 0) > p.target,
  )
  if (target) return notify(tr('Target reached', 'Prix cible atteint'), target)
  for (const area of p.areas) {
    const rows = area
      .filter((id) => names.has(id))
      .sort((a, b) => prices[a] - prices[b])
    if (rows.length < 3) continue
    const raised = rows.filter((id) => rises[id])
    const first = rows[0]
    const middle = Math.floor(rows.length / 2)
    const gap =
      (prices[rows[middle]] + prices[rows[rows.length - 1 - middle]]) / 2 -
      prices[first]
    if (
      p.rising &&
      raised.length >= Math.max(3, rows.length / 5) &&
      raised.some((id) => rises[id] === now) &&
      !rises[first] &&
      raised.some((id) => prices[id] - prices[first] >= p.minimum)
    ) {
      return notify(
        tr(
          raised.length + ' stations raised prices in the last hour',
          raised.length + ' stations ont augmenté leurs prix en une heure',
        ),
        first,
      )
    }
    if (
      p.deal &&
      gap >= p.minimum &&
      prices[first] < (old.prices[first] ?? 0)
    ) {
      const savings = ((gap * p.litres) / 100).toLocaleString(
        p.french ? 'fr-CA' : 'en-CA',
        { style: 'currency', currency: 'CAD' },
      )
      return notify(
        tr(
          'Save ' + savings + ' vs. the local median',
          'Économisez ' + savings + ' sur le prix médian local',
        ),
        first,
        ' · ' + p.litres + ' L',
      )
    }
  }
  const dropped = sorted.filter(
    (id) => (old.prices?.[id] ?? 0) - prices[id] >= p.minimum,
  )
  if (
    p.low &&
    dropped.length &&
    (await monthLow(dropped[0], prices[dropped[0]]))
  ) {
    return notify(tr('30-day low', 'Creux de 30 jours'), dropped[0])
  }
  if (p.drop && dropped.length) {
    const id = dropped[0]
    return notify(
      tr('Price down ', 'Baisse de ') + cents(old.prices[id] - prices[id]),
      id,
    )
  }
  if (
    p.weekly &&
    state.best &&
    now - (old.weekly ?? state.started) >= 7 * DAY
  ) {
    return {
      state: { ...state, sent: now, weekly: now, best: undefined },
      notice: {
        title: tr(
          'Lowest observed this week',
          'Meilleur prix observé cette semaine',
        ),
        body: grade + ' · ' + cents(state.best.price) + ' · ' + state.best.name,
      },
    }
  }
  return { state }
}
