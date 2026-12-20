import { PumpPrice } from '#/components/PumpPrice'
import { Delta, Keys, LevelKeys } from '#/components/history/parts'
import { formatDay, formatDayTime, formatHour } from '#/lib/format'
import { DAY } from '#/lib/history'
import { fuelLabel, cents, price, tankDollars } from '#/lib/i18n'
import { changeOver, clock } from '#/lib/price-patterns'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { PricePoint } from '#/lib/history'
import type { Jump, Level, Standing, dailySwing } from '#/lib/price-patterns'
import type { Fuel } from '#/lib/stations'

const LEVEL_FILL: Record<Level, string> = {
  low: 'bg-tier-0',
  usual: 'bg-tier-2',
  high: 'bg-tier-4',
}

function levelTitle(level: Level) {
  switch (level) {
    case 'low':
      return m.history_level_low()
    case 'usual':
      return m.history_level_usual()
    case 'high':
      return m.history_level_high()
  }
}

/** Where the latest price sits in the past month, in a sentence. */
function standingText(standing: Standing) {
  const { now, min, max, days, level } = standing
  const percent = (share: number) => Math.min(99, Math.round(share * 100))
  const dearer = percent(standing.dearer)
  const cheaper = percent(standing.cheaper)
  if (level === 'usual')
    return m.history_standing_usual({ dearer, cheaper, days })
  if (level === 'low')
    return now.price <= min
      ? m.history_standing_lowest({ days })
      : m.history_standing_low({ percent: dearer, days })
  return now.price >= max
    ? m.history_standing_highest({ days })
    : m.history_standing_high({ percent: cheaper, days })
}

/** The price now, whether that's low or high, and where it came from. */
export function Verdict({
  points,
  standing,
  swing,
  jumps,
  place,
  fuel,
  priceLabel,
}: {
  points: ReadonlyArray<PricePoint>
  standing: Standing | null
  swing: ReturnType<typeof dailySwing>
  jumps: ReadonlyArray<Jump>
  place: string
  fuel: Fuel
  priceLabel: string
}) {
  const locale = getLocale()
  const now = points[points.length - 1]
  const changes = [
    { label: m.history_change_day(), change: changeOver(points, 1) },
    { label: m.history_change_week(), change: changeOver(points, 7) },
    { label: m.history_change_month(), change: changeOver(points, 30) },
  ]
  return (
    <div className="border">
      <div className="grid lg:grid-cols-2">
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="text-sm">
            <h2 className="font-semibold">
              {place} · {fuelLabel(fuel)}
            </h2>
            <p className="text-muted-foreground">
              {priceLabel} · {formatDayTime(now.at, locale)}
            </p>
          </div>
          <PumpPrice price={now.price} unit className="text-7xl sm:text-8xl" />
          <div className="flex flex-col gap-1">
            {standing ? (
              <>
                <p className="flex items-center gap-2 text-xl font-semibold tracking-tight">
                  <span
                    aria-hidden
                    className={cn('size-3', LEVEL_FILL[standing.level])}
                  />
                  {levelTitle(standing.level)}
                </p>
                <p className="text-sm text-muted-foreground">
                  {standingText(standing)}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                {m.history_standing_short()}
              </p>
            )}
          </div>
        </div>
        {standing && <PriceScale standing={standing} />}
      </div>
      <dl className="grid grid-cols-2 gap-px border-t bg-border lg:grid-cols-4">
        {changes.map(({ label, change }) => (
          <Stat
            key={label}
            label={label}
            value={change ? <Delta cents={change.cents} /> : '—'}
          >
            {change
              ? m.history_change_from({
                  price: price(change.price),
                  time: formatDayTime(change.at, locale),
                })
              : m.history_change_unknown()}
          </Stat>
        ))}
        <Moment
          swing={swing}
          jump={jumps.at(-1)}
          standing={standing}
          now={now.at}
        />
      </dl>
    </div>
  )
}

/** The most useful thing to know next: the hour, the cycle, or the norm. */
function Moment({
  swing,
  jump,
  standing,
  now,
}: {
  swing: ReturnType<typeof dailySwing>
  jump?: Jump
  standing: Standing | null
  now: number
}) {
  const locale = getLocale()
  if (swing?.reliable)
    return (
      <Stat
        label={m.history_best_hour()}
        value={formatHour(swing.cheap, locale)}
      >
        {m.history_best_hour_detail({
          amount: cents(swing.cents),
          hour: formatHour(swing.dear, locale),
        })}
        <br />
        {tankDollars(swing.cents)}
      </Stat>
    )
  if (jump)
    return (
      <Stat label={m.history_last_jump()} value={<Delta cents={jump.rise} />}>
        {m.history_last_jump_detail({
          date: formatDay(jump.at, locale),
          days: Math.round((clock(now).noon - jump.at) / DAY),
        })}
      </Stat>
    )
  return (
    <Stat
      label={m.history_typical()}
      value={standing ? price(standing.typical) : '—'}
    >
      {standing
        ? m.history_typical_detail({ days: standing.days })
        : m.history_change_unknown()}
    </Stat>
  )
}

function Stat({
  label,
  value,
  children,
}: {
  label: string
  value: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1 bg-background px-5 py-4 sm:px-6 sm:py-5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-2xl font-semibold tracking-tight whitespace-nowrap">
        {value}
      </dd>
      <dd className="text-xs text-muted-foreground">{children}</dd>
    </div>
  )
}

/** Half the step between two prices, so one at a limit sits inside its zone. */
const EDGE_CENTS = 0.5

/** The past month from its lowest to its highest price, and the latest on it. */
function PriceScale({ standing }: { standing: Standing }) {
  const { now, days, min, max, minAt, maxAt, typical, levels } = standing
  const gap = now.price - typical
  const start = min - EDGE_CENTS
  const end = max + EDGE_CENTS
  const limit = (value: number) => Math.min(end, Math.max(start, value))
  const edge = Math.min(EDGE_CENTS, (levels.high - levels.low) / 2)
  // Without a low price there's no green, and likewise without a high one.
  const lowEnd = levels.low < min ? start : limit(levels.low + edge)
  const highStart = levels.high > max ? end : limit(levels.high - edge)
  const zones: Array<{ level: Level; width: number }> = [
    { level: 'low', width: lowEnd - start },
    { level: 'usual', width: highStart - lowEnd },
    { level: 'high', width: end - highStart },
  ]
  const left = ((now.price - start) / (end - start)) * 100
  return (
    <figure className="flex min-w-0 flex-col gap-6 border-t p-5 sm:p-6 lg:border-t-0 lg:border-l">
      <figcaption className="text-sm">
        <strong className="font-semibold">{m.history_scale({ days })}</strong>
        <span className="block text-muted-foreground">
          {Math.abs(gap) < EDGE_CENTS
            ? m.history_scale_typical({ typical: price(typical) })
            : (gap > 0 ? m.history_scale_above : m.history_scale_below)({
                amount: cents(gap),
                typical: price(typical),
                tank: tankDollars(gap),
              })}
        </span>
      </figcaption>
      <div className="my-auto flex flex-col gap-2">
        <div className="relative pt-7">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 z-10 -translate-x-1/2 border-l-2 border-foreground"
            style={{ left: `${left}%` }}
          />
          <span
            className="absolute top-0 px-2 text-sm leading-5 font-semibold whitespace-nowrap"
            style={
              left > 50 ? { right: `${100 - left}%` } : { left: `${left}%` }
            }
          >
            {m.history_now_price({ price: price(now.price) })}
          </span>
          <div aria-hidden className="flex h-12 gap-0.5">
            {zones
              .filter((zone) => zone.width > 0)
              .map((zone) => (
                <div
                  key={zone.level}
                  className={LEVEL_FILL[zone.level]}
                  style={{ flex: zone.width }}
                />
              ))}
          </div>
        </div>
        <dl className="flex justify-between text-sm">
          <Extreme label={m.history_lowest()} at={minAt} value={min} />
          <Extreme
            label={m.history_highest()}
            at={maxAt}
            value={max}
            className="text-right"
          />
        </dl>
      </div>
      <Keys>
        <LevelKeys levels={levels} />
      </Keys>
    </figure>
  )
}

function Extreme({
  label,
  at,
  value,
  className,
}: {
  label: string
  at: number
  value: number
  className?: string
}) {
  return (
    <div className={className}>
      <dt className="text-xs text-muted-foreground">
        {label} · {formatDay(at, getLocale())}
      </dt>
      <dd className="font-semibold tabular-nums">{price(value)}</dd>
    </div>
  )
}
