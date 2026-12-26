import { PriceMove, PumpPrice } from '#/components/PumpPrice'
import { DayChart } from '#/components/charts/DayChart'
import {
  Popover,
  PopoverAnchor,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '#/components/ui/popover'
import { formatDate, formatWeekday } from '#/lib/format'
import { cents, hourName } from '#/lib/i18n'
import { weekdayOf } from '#/lib/price-patterns'
import { medianGap } from '#/lib/pricing'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { FuelToday } from '#/lib/today'

function besideToday(gap: number) {
  if (gap === 0) return m.day_same()
  return (gap < 0 ? m.day_less : m.day_more)({ amount: cents(gap) })
}

/** A day on the road: press it for how its price went, hour by hour. */
export function RoadDay({
  fuel,
  at,
  hour,
  price,
  hours,
  today,
  y,
  className,
  children,
}: {
  fuel: FuelToday
  at: number
  /** The time of day its price is from. */
  hour: number
  price: number
  hours: ReadonlyArray<number | null>
  today: boolean
  /** How far down the climb it is, in percent. */
  y: number
  className?: string
  /** Its price and its marker by the road. */
  children: React.ReactNode
}) {
  const name = today
    ? m.history_today()
    : m.day_name({
        weekday: formatWeekday(weekdayOf(at), getLocale()),
        date: formatDate(at, getLocale()),
      })
  const flat = new Set(hours.filter((h) => h != null)).size < 2
  return (
    <Popover>
      <PopoverTrigger className={className}>{children}</PopoverTrigger>
      {/* All of the road and its prices at that day, so none are covered. */}
      <PopoverAnchor
        className="pointer-events-none absolute h-[calc(var(--climb)+5.5rem)]"
        style={{ top: `calc(var(--climb) * ${-y / 100} - 4.25rem)` }}
      />
      <PopoverContent
        aria-label={name}
        side="bottom"
        // Clear of the tabs at the bottom of phones.
        collisionPadding={{ top: 16, right: 16, bottom: 72, left: 16 }}
        className="w-80 max-w-[calc(100vw-2rem)]"
      >
        <PopoverHeader className="flex-row items-start justify-between gap-3">
          <div className="grid gap-0.5">
            <PopoverTitle className="leading-tight first-letter:uppercase">
              {name}
            </PopoverTitle>
            <PopoverDescription className="leading-snug">
              {!today && besideToday(medianGap(price, fuel.price))}
              {today && fuel.day === 0 && m.today_same()}
              {today && !!fuel.day && (
                <PriceMove change={fuel.day}>{m.today_since()}</PriceMove>
              )}
            </PopoverDescription>
          </div>
          <div className="grid justify-items-end gap-1">
            <PumpPrice price={price} unit className="text-4xl" />
            <span className="text-[13px] leading-none text-muted-foreground">
              {m.day_at({ hour: hourName(hour) })}
            </span>
          </div>
        </PopoverHeader>
        {flat ? (
          <p className="text-[15px]">
            {today ? m.day_flat_today() : m.day_flat()}
          </p>
        ) : (
          <DayChart hours={hours} label={m.day_hours({ day: name })} />
        )}
      </PopoverContent>
    </Popover>
  )
}
