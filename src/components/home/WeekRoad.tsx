import { RoadDay } from './RoadDay'
import { Traffic } from './Traffic'
import { roadThrough, stopsOf } from './week-stops'
import { PumpPrice } from '#/components/PumpPrice'
import { priceTier } from '#/components/charts/colours'
import { formatWeekday } from '#/lib/format'
import { hourName, price as priceText } from '#/lib/i18n'
import { weekdayOf } from '#/lib/price-patterns'
import { cn } from '#/lib/utils'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { Level } from '#/lib/price-patterns'
import type { FuelToday } from '#/lib/today'

/**
 * The past week as a road between the sky and the map, which climbs and drops
 * with the price and ends at today's sign.
 */
export function WeekRoad({
  fuel,
  hour,
  lowest,
  mood,
  className,
}: {
  fuel?: FuelToday
  /** The time of day that every day's price is from. */
  hour: number
  /** The price at the cheapest station. */
  lowest?: number
  mood: Level
  className?: string
}) {
  const stops = fuel ? stopsOf(fuel.week) : []
  const road = roadThrough(stops)
  const paint = {
    d: road.paint,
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
          d={road.sky}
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
        <g className="stroke-primary stroke-[2.5px]" strokeDasharray="15 13">
          <path {...paint} />
        </g>
      </svg>
      {stops.length > 0 && <Traffic road={road.drive} />}
      {fuel && (
        <ol aria-label={m.week_title({ hour: hourName(hour) })}>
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
                hour={hour}
                price={price}
                hours={hours}
                today={today}
                y={y}
                className="group pointer-events-auto absolute -bottom-5 flex min-w-11 -translate-x-1/2 cursor-pointer flex-col items-center rounded-xl pb-5 outline-none focus-visible:ring-3 focus-visible:ring-ring md:min-w-20"
              >
                {/* On the far side of the road, out of the way of the cars. */}
                <span
                  aria-hidden
                  className="absolute bottom-9.25 size-3 translate-y-1/2 rounded-full border-2 border-(--beyond) group-hover:border-foreground group-aria-expanded:border-foreground md:bottom-10.25 md:size-3.5"
                  style={
                    {
                      '--beyond': `var(--sky-${mood}-end)`,
                      background: `var(--tier-${priceTier(fuel.standing, price)})`,
                    } as React.CSSProperties
                  }
                />
                <span
                  className={cn(
                    'mb-[calc(1.625rem+var(--climb)*var(--lift))] grid justify-items-center gap-0.5 text-xs whitespace-nowrap md:mb-8 md:text-[15px]',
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
                    <span className="grid justify-items-center gap-1 rounded-2xl border-3 border-primary-foreground bg-primary px-4 py-2.5 text-primary-foreground shadow-float">
                      <span className="text-[15px] leading-none font-semibold">
                        {`${m.history_today()}, ${hourName(hour)}`}
                      </span>
                      <PumpPrice
                        price={price}
                        unit
                        className="text-[2.75rem] lg:text-[3.5rem]"
                      />
                      {/* The lowest price comes later: its line is kept for it. */}
                      <span className="min-h-[2lh] text-center text-[13px] leading-tight font-medium">
                        <span className="block">{m.sign_typical()}</span>
                        {lowest != null && (
                          <span className="block">
                            {m.sign_lowest({ price: priceText(lowest) })}
                          </span>
                        )}
                      </span>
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
