import { PriceMove, PumpPrice } from '#/components/PumpPrice'
import { priceColours } from '#/components/charts/colours'
import { formatDay } from '#/lib/format'
import { DAY } from '#/lib/history'
import {
  cents,
  daysCount,
  fuelLabel,
  hereText,
  hourName,
  price,
  tankSaving,
} from '#/lib/i18n'
import { changeOver, clock } from '#/lib/price-patterns'
import { medianGap } from '#/lib/pricing'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { PricePoint } from '#/lib/history'
import type { Jump, Standing, dailySwing } from '#/lib/price-patterns'
import type { Fuel } from '#/lib/stations'

function headline(standing: Standing | null) {
  switch (standing?.level) {
    case 'low':
      return m.today_low()
    case 'usual':
      return m.today_usual()
    case 'high':
      return m.today_high()
    default:
      return m.today_unknown()
  }
}

/** Where the latest price sits in the past month, in a sentence. */
function standingText(standing: Standing | null) {
  if (!standing) return m.stats_short()
  const { now, min, max, days, level } = standing
  if (min === max) return m.stats_flat({ days })
  const percent = (share: number) => Math.min(99, Math.round(share * 100))
  const dearer = percent(standing.dearer)
  const cheaper = percent(standing.cheaper)
  if (level === 'usual') return m.stats_between({ dearer, cheaper, days })
  if (level === 'low')
    return now.price <= min
      ? m.stats_lowest({ days })
      : m.today_dearer({ percent: dearer, days })
  return now.price >= max
    ? m.stats_highest({ days })
    : m.today_cheaper({ percent: cheaper, days })
}

/** Is it low or high, how did it get there, and how is it elsewhere? */
export function Answer({
  points,
  standing,
  swing,
  jumps,
  fuel,
  priceLabel,
  reference,
}: {
  points: ReadonlyArray<PricePoint>
  standing: Standing | null
  swing: ReturnType<typeof dailySwing>
  jumps: ReadonlyArray<Jump>
  fuel: Fuel
  /** What the price is: a pump's, or the middle of many. */
  priceLabel: string
  /** The place its prices are compared with, if any. */
  reference?: string
}) {
  const now = points[points.length - 1]
  const changes = [
    { label: m.stats_in_day(), change: changeOver(points, 1) },
    { label: m.stats_in_week(), change: changeOver(points, 7) },
    { label: m.stats_in_month(), change: changeOver(points, 30) },
  ]
  return (
    <section className="grid min-w-0 gap-x-12 gap-y-5 rounded-3xl bg-card p-5 shadow-card sm:p-6 lg:grid-cols-2 lg:gap-y-6">
      <div className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 sm:gap-x-6 sm:gap-y-1.5">
        <div className="rounded-lg bg-primary px-3 py-2 text-primary-foreground sm:row-span-2 sm:px-4 sm:py-3">
          <PumpPrice
            price={now.price}
            unit
            className="text-[2.5rem] min-[375px]:text-5xl sm:text-6xl"
          />
          <p className="text-[13px] font-semibold">{fuelLabel(fuel)}</p>
        </div>
        <h2 className="text-xl leading-tight font-bold tracking-tight text-balance min-[375px]:text-2xl sm:self-end">
          {headline(standing)}
        </h2>
        <div className="col-span-full sm:col-start-2 sm:self-start">
          <p className="text-pretty">{standingText(standing)}</p>
          <p className="mt-1.5 text-[13px] text-muted-foreground">
            {priceLabel}
          </p>
        </div>
      </div>
      {standing && standing.min !== standing.max && (
        <MonthScale standing={standing} />
      )}
      <dl className="grid grid-cols-6 gap-x-2 gap-y-4 border-t pt-4 lg:col-span-2 lg:flex lg:gap-x-6 lg:*:flex-1">
        {changes.map(({ label, change }) => (
          <Tile
            key={label}
            label={label}
            value={change ? <PriceMove change={change.cents} /> : '—'}
            className="col-span-2"
          >
            {change
              ? m.stats_was({ price: price(change.price) })
              : m.stats_no_past()}
          </Tile>
        ))}
        {reference && now.reference != null && (
          <Tile
            label={reference}
            value={price(now.reference)}
            className="col-span-3"
          >
            {hereText(medianGap(now.price, now.reference))}
          </Tile>
        )}
        <Moment
          swing={swing}
          jump={jumps.at(-1)}
          standing={standing}
          now={now.at}
          className={reference ? 'col-span-3' : 'col-span-6'}
        />
      </dl>
    </section>
  )
}

/** The most useful thing to know next: the hour, the cycle, or the norm. */
function Moment({
  swing,
  jump,
  standing,
  now,
  className,
}: {
  swing: ReturnType<typeof dailySwing>
  jump?: Jump
  standing: Standing | null
  now: number
  className?: string
}) {
  if (swing?.reliable)
    return (
      <Tile
        label={m.stats_best_hour()}
        value={hourName(swing.cheap)}
        className={className}
      >
        {m.stats_best_hour_detail({
          amount: cents(swing.cents),
          hour: hourName(swing.dear),
        })}
      </Tile>
    )
  if (jump)
    return (
      <Tile
        label={m.stats_last_jump()}
        value={<PriceMove change={jump.rise} />}
        className={className}
      >
        {m.stats_last_jump_detail({
          date: formatDay(jump.at, getLocale()),
          days: daysCount(Math.round((clock(now).noon - jump.at) / DAY)),
        })}
      </Tile>
    )
  if (!standing) return null
  return (
    <Tile
      label={m.history_hour_usual()}
      value={price(standing.typical)}
      className={className}
    >
      {m.stats_usual_detail({ days: standing.days })}
    </Tile>
  )
}

function Tile({
  label,
  value,
  className,
  children,
}: {
  label: string
  value: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn('min-w-0', className)}>
      <dt className="text-[13px] leading-tight text-muted-foreground">
        {label}
      </dt>
      <dd className="figures mt-1 text-lg leading-tight font-bold tracking-tight min-[375px]:text-xl">
        {value}
      </dd>
      <dd className="mt-0.5 text-[13px] leading-tight text-pretty text-muted-foreground">
        {children}
      </dd>
    </div>
  )
}

/** The past month from its lowest to its highest price, and the one now. */
function MonthScale({ standing }: { standing: Standing }) {
  const { now, days, min, max, minAt, maxAt, typical } = standing
  const gap = medianGap(now.price, typical)
  const at = (value: number) => ((value - min) / (max - min)) * 100
  const left = at(now.price)
  return (
    <figure className="grid content-center gap-3">
      <figcaption>
        <h3 className="font-semibold">{m.stats_scale({ days })}</h3>
        <p className="text-pretty text-muted-foreground">
          {gap === 0
            ? m.stats_as_usual({ typical: price(typical) })
            : (gap > 0 ? m.stats_above_usual : m.stats_below_usual)({
                amount: cents(gap),
                typical: price(typical),
                tank: tankSaving(gap),
              })}
        </p>
      </figcaption>
      <div>
        <div className="relative mx-2 mt-7 h-3">
          <div
            aria-hidden
            className="absolute -inset-x-2 inset-y-0 rounded-full"
            style={{ background: priceColours(standing, at) }}
          />
          <span
            className="absolute bottom-full mb-2 text-[13px] font-semibold whitespace-nowrap"
            // Slides from its left edge to its right one, like the dot under it.
            style={{ left: `${left}%`, transform: `translateX(-${left}%)` }}
          >
            {m.stats_now({ price: price(now.price) })}
          </span>
          <span
            aria-hidden
            className="absolute top-1/2 size-5 -translate-1/2 rounded-full border-3 border-foreground bg-primary ring-2 ring-card"
            style={{ left: `${left}%` }}
          />
        </div>
        <dl className="mt-3 flex justify-between text-[13px]">
          <Extreme label={m.history_lowest()} value={min} day={minAt} />
          <Extreme
            label={m.history_highest()}
            value={max}
            day={maxAt}
            className="text-right"
          />
        </dl>
      </div>
    </figure>
  )
}

function Extreme({
  label,
  value,
  day,
  className,
}: {
  label: string
  value: number
  day: number
  className?: string
}) {
  return (
    <div className={className}>
      <dt className="sr-only">{label}</dt>
      <dd>
        <span className="font-semibold">{price(value)}</span>{' '}
        <span className="text-muted-foreground">
          {formatDay(day, getLocale())}
        </span>
      </dd>
    </div>
  )
}
