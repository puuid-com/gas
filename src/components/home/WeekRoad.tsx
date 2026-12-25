import { RoadDay } from './RoadDay'
import { RoadVehicle } from './RoadVehicle'
import { stopsOf } from './week-stops'
import type { Model } from './vehicles'
import { PumpPrice } from '#/components/PumpPrice'
import { priceTier } from '#/components/charts/colours'
import { formatWeekday } from '#/lib/format'
import { weekdayOf } from '#/lib/price-patterns'
import { cn } from '#/lib/utils'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { Level } from '#/lib/price-patterns'
import type { FuelToday } from '#/lib/today'

/** Far enough past the first and last days to leave the widest screens. */
const [WEST, EAST] = [-300, 400]

/** Level at each day, then up or down to the next. */
function roadThrough(stops: ReadonlyArray<{ x: number; y: number }>) {
  const start = stops.at(0) ?? { x: 0, y: 50 }
  const bends = stops.slice(1).map((to, i) => {
    const from = stops[i]
    const half = (from.x + to.x) / 2
    return `C${half} ${from.y} ${half} ${to.y} ${to.x} ${to.y}`
  })
  return `M${WEST} ${start.y}H${start.x}${bends.join('')}H${EAST}`
}

/**
 * The past week as a road between the sky and the map, which climbs and drops
 * with the price and ends at today's sign.
 */
export function WeekRoad({
  fuel,
  mood,
  vehicles,
  className,
}: {
  fuel?: FuelToday
  mood: Level
  vehicles: ReadonlyArray<Model>
  className?: string
}) {
  const stops = fuel ? stopsOf(fuel.week) : []
  const road = roadThrough(stops)
  const paint = {
    d: road,
    fill: 'none',
    vectorEffect: 'non-scaling-stroke',
    className: 'pointer-events-auto',
  } as const
  return (
    <div
      className={cn(
        'relative mr-4.5 ml-3.5 h-(--climb) md:mr-23 md:ml-6.5',
        stops.length > 0 && 'motion-safe:moving-road',
        className,
      )}
    >
      <svg
        aria-hidden
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
      >
        {/* The sky down to the road: under it is the map. */}
        <path
          d={`${road}V-4H${WEST}Z`}
          fill={`var(--sky-${mood}-end)`}
          className="pointer-events-auto"
        />
        <g className="stroke-(--road) stroke-[34px] md:stroke-[42px]">
          <path {...paint} />
        </g>
        <g className="stroke-(--road-line) stroke-[26px] md:stroke-[34px]">
          <path {...paint} />
        </g>
        <g className="stroke-(--road) stroke-[22.5px] md:stroke-[30.5px]">
          <path {...paint} />
        </g>
        <g
          className="road-dashes stroke-primary stroke-[2.5px]"
          strokeDasharray="15 13"
        >
          <path {...paint} />
        </g>
      </svg>
      {fuel && (
        <ol aria-label={m.week_title()}>
          {stops.map(({ at, today, price, hours, x, y, lift }) => (
            <li
              key={at}
              className="absolute"
              style={{ left: `${x}%`, top: `${y}%` }}
            >
              {/* From its words down to the bottom of the road. */}
              <RoadDay
                fuel={fuel}
                at={at}
                price={price}
                hours={hours}
                today={today}
                y={y}
                className="group pointer-events-auto absolute -bottom-5 flex min-w-11 -translate-x-1/2 cursor-pointer flex-col items-center rounded-xl pb-5 outline-none focus-visible:ring-3 focus-visible:ring-ring md:min-w-20"
              >
                <RoadVehicle
                  model={vehicles[weekdayOf(at)]}
                  tier={priceTier(fuel.standing, price)}
                  className="road-vehicle bottom-5 w-[min(11vw,3.5rem)] group-hover:drop-shadow-[0_0_3px_white] group-aria-expanded:drop-shadow-[0_0_3px_white] md:w-16 lg:w-19"
                />
                <span
                  className={cn(
                    'mb-[calc(clamp(1.5rem,6.4vw,1.875rem)+var(--climb)*var(--lift))] grid justify-items-center gap-0.5 text-xs whitespace-nowrap md:mb-10 md:text-[15px]',
                    today && 'md:hidden',
                  )}
                  style={{ '--lift': lift } as React.CSSProperties}
                >
                  <span className={today ? 'font-semibold' : undefined}>
                    {today
                      ? m.history_today_short()
                      : formatWeekday(weekdayOf(at), getLocale(), 'short')}
                  </span>
                  <PumpPrice
                    price={price}
                    className="text-[1.0625rem] md:text-2xl"
                  />
                </span>
                {today && (
                  <span className="mb-5 flex flex-col items-center max-md:hidden">
                    <span className="grid gap-1 rounded-2xl border-3 border-primary-foreground bg-primary px-4 py-2.5 text-primary-foreground shadow-float">
                      <span className="text-[15px] leading-none font-semibold">
                        {m.history_today()}
                      </span>
                      <PumpPrice
                        price={price}
                        unit
                        className="text-[2.75rem] lg:text-[3.5rem]"
                      />
                    </span>
                    <span className="h-5 w-1.5 bg-primary-foreground dark:bg-primary" />
                  </span>
                )}
              </RoadDay>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
