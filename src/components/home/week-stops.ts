import type { FuelToday } from '#/lib/today'

/** A week that moved less than this, in ¢/L, isn't drawn as a mountain. */
const FULL_CLIMB = 5

/** Where each day is along the road, in percent: higher when it cost more. */
export function stopsOf(week: FuelToday['week']) {
  const last = week.length - 1
  const days = week.flatMap(({ at, price, hours }, i) =>
    price == null
      ? []
      : [
          {
            at,
            price,
            hours,
            today: i === last,
            x: last ? (i / last) * 100 : 100,
          },
        ],
  )
  const prices = days.map((d) => d.price)
  const [low, high] = [Math.min(...prices), Math.max(...prices)]
  const climb = Math.max(high - low, FULL_CLIMB)
  const top = (high + low + climb) / 2
  const y = (cost: number) => ((top - cost) / climb) * 100
  return days.map((d, i) => {
    const beside = [days.at(i + 1), i ? days[i - 1] : undefined]
    const above = Math.max(...beside.map((b) => (b ? b.price - d.price : 0)), 0)
    // The share of the climb its words go up by, clear of a road that rises.
    return { ...d, y: y(d.price), lift: (above / climb) * 0.45 }
  })
}
