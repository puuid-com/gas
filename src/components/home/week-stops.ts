import type { FuelToday } from '#/lib/today'

/** A week that moved less than this, in ¢/L, isn't drawn as a mountain. */
const FULL_CLIMB = 5

/** Far enough past the first and last days to leave the widest screens. */
const [WEST, EAST] = [-300, 400]

/**
 * Level at each day, then up or down to the next: the path to paint, the sky
 * over it, and the way cars go, from off one side of the screen to the other.
 */
export function roadThrough(stops: ReadonlyArray<{ x: number; y: number }>) {
  const start = stops.at(0) ?? { x: 0, y: 50 }
  const end = stops.at(-1) ?? start
  const bends = stops.slice(1).map((to, i) => {
    const from = stops[i]
    return { from, to, half: (from.x + to.x) / 2 }
  })
  const curves = bends.map(
    ({ from, to, half }) =>
      `C${half} ${from.y} ${half} ${to.y} ${to.x} ${to.y}`,
  )
  const paint = `M${WEST} ${start.y}H${start.x}${curves.join('')}H${EAST}`
  const drive = [
    `from calc(50cqw - 50vw - 6rem) ${start.y}cqh`,
    `line to ${start.x}cqw ${start.y}cqh`,
    ...bends.map(
      ({ from, to, half }) =>
        `curve to ${to.x}cqw ${to.y}cqh with ${half}cqw ${from.y}cqh / ${half}cqw ${to.y}cqh`,
    ),
    `line to calc(50cqw + 50vw + 6rem) ${end.y}cqh`,
  ]
  return {
    paint,
    sky: `${paint}V-4H${WEST}Z`,
    drive: `shape(${drive.join(', ')})`,
  }
}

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
