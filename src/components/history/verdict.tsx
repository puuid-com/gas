import { IconChevronDown } from '@tabler/icons-react'
import { Button } from '#/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '#/components/ui/collapsible'
import { PumpPrice } from '#/components/PumpPrice'
import { Delta, Keys, LevelKeys } from '#/components/history/parts'
import { formatDay, formatDayTime, formatHour } from '#/lib/format'
import { DAY } from '#/lib/history'
import { fuelLabel, cents, price, tankDollars } from '#/lib/i18n'
import { changeOver, clock } from '#/lib/price-patterns'
import { medianGap } from '#/lib/pricing'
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
  if (min === max) return m.history_standing_flat({ days })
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
  reference,
}: {
  points: ReadonlyArray<PricePoint>
  standing: Standing | null
  swing: ReturnType<typeof dailySwing>
  jumps: ReadonlyArray<Jump>
  place: string
  fuel: Fuel
  priceLabel: string
  reference?: string
}) {
  const locale = getLocale()
  const now = points[points.length - 1]
  const changes = [
    { label: m.history_change_day(), change: changeOver(points, 1) },
    { label: m.history_change_week(), change: changeOver(points, 7) },
    { label: m.history_change_month(), change: changeOver(points, 30) },
  ]
  return (
    <Collapsible className="grid items-center gap-x-10 border-y md:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-3 py-4 sm:py-5">
        <h2 className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className="font-semibold">
            {place} · {fuelLabel(fuel)}
          </span>
          <span className="text-xs text-muted-foreground">
            {priceLabel} · {formatDayTime(now.at, locale)}
          </span>
        </h2>
        <div className="flex items-center gap-4 sm:gap-6">
          <PumpPrice price={now.price} unit className="text-5xl sm:text-6xl" />
          <div className="text-[13px] text-muted-foreground">
            {standing ? (
              <>
                <p className="mb-0.5 flex items-center gap-2 text-base font-semibold tracking-tight text-foreground">
                  <span
                    aria-hidden
                    className={cn(
                      'size-2.5 shrink-0',
                      LEVEL_FILL[standing.level],
                    )}
                  />
                  {levelTitle(standing.level)}
                </p>
                <p>{standingText(standing)}</p>
              </>
            ) : (
              m.history_standing_short()
            )}
          </div>
        </div>
        {reference && now.reference != null && (
          <p className="flex flex-wrap items-center gap-x-2 text-[13px] text-muted-foreground">
            {m.history_region_median({ region: reference })}
            <strong className="font-medium text-foreground tabular-nums">
              {price(now.reference)}
            </strong>
            <Delta cents={medianGap(now.price, now.reference)} />
          </p>
        )}
      </div>
      <CollapsibleTrigger asChild>
        <Button
          variant="ghost"
          className="h-10 justify-between rounded-none border-t px-0 md:hidden [&[aria-expanded=true]>svg]:rotate-180"
        >
          <span className="flex items-center gap-2">
            {changes[0].label}
            {changes[0].change ? (
              <Delta cents={changes[0].change.cents} />
            ) : (
              '—'
            )}
          </span>
          <span className="ml-auto">{m.history_details()}</span>
          <IconChevronDown aria-hidden />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent
        forceMount
        className="contents max-md:data-[state=closed]:hidden"
      >
        {standing && <PriceScale standing={standing} />}
        <dl className="col-span-full grid grid-cols-2 gap-px border-t bg-border sm:grid-cols-4">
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
      </CollapsibleContent>
    </Collapsible>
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
    <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5 bg-background px-3 py-3 odd:max-sm:pl-0 sm:px-4 sm:first:pl-0 sm:last:pr-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-base font-semibold tracking-tight whitespace-nowrap">
        {value}
      </dd>
      <dd className="w-full text-xs text-muted-foreground">{children}</dd>
    </div>
  )
}

/** Half the step between two prices, so one at a limit sits inside its zone. */
const EDGE_CENTS = 0.5

/** The past month from its lowest to its highest price, and the latest on it. */
function PriceScale({ standing }: { standing: Standing }) {
  const { now, days, min, max, minAt, maxAt, typical, levels } = standing
  const gap = medianGap(now.price, typical)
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
    <figure className="flex min-w-0 flex-col gap-2 border-t py-4 md:border-t-0">
      <figcaption className="text-[13px]">
        <strong className="font-semibold">
          {m.history_scale({ days })} ·{' '}
        </strong>
        <span className="text-muted-foreground">
          {gap === 0
            ? m.history_scale_typical({ typical: price(typical) })
            : (gap > 0 ? m.history_scale_above : m.history_scale_below)({
                amount: cents(gap),
                typical: price(typical),
                tank: tankDollars(gap),
              })}
        </span>
      </figcaption>
      <div className="flex flex-col gap-1.5">
        <div className="relative pt-5">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-y-0 z-10 -translate-x-1/2 border-l-2 border-foreground"
            style={{ left: `${left}%` }}
          />
          <span
            className="absolute top-0 px-2 text-xs font-semibold whitespace-nowrap"
            style={
              left > 50 ? { right: `${100 - left}%` } : { left: `${left}%` }
            }
          >
            {m.history_now_price({ price: price(now.price) })}
          </span>
          <div aria-hidden className="flex h-2 gap-0.5">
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
      {min !== max && (
        <Keys>
          <LevelKeys levels={levels} />
        </Keys>
      )}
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
    <div
      className={cn(
        'flex flex-wrap items-baseline gap-x-1.5',
        className && 'flex-row-reverse',
        className,
      )}
    >
      <dt className="text-xs text-muted-foreground">
        {label} · {formatDay(at, getLocale())}
      </dt>
      <dd className="text-xs font-semibold tabular-nums">{price(value)}</dd>
    </div>
  )
}
