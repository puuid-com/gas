import { useState } from 'react'
import {
  IconArrowDownRight,
  IconArrowUpRight,
  IconChevronsLeft,
  IconChevronsRight,
  IconMapPin,
} from '@tabler/icons-react'
import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  GapChart,
  SpreadChart,
  StepChart,
  TrendChart,
} from '#/components/history/lazy-charts'
import { PumpPrice } from '#/components/PumpPrice'
import { StaleNotice, StaleTag } from '#/components/StaleMark'
import { Button } from '#/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '#/components/ui/collapsible'
import { Skeleton } from '#/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table'
import { usePickPlace } from '#/hooks/use-history-search'
import { useNow } from '#/hooks/use-now'
import { groupCities } from '#/lib/cities'
import {
  formatCents,
  formatDay,
  formatDayTime,
  formatDollars,
  formatHour,
  formatPrice,
  formatRelative,
  formatSignedCents,
  formatWeekday,
} from '#/lib/format'
import { QUEBEC, STALE_DAYS, isStale, unchangedDays } from '#/lib/history'
import { staleListQueryOptions } from '#/lib/history.query'
import { fuelLabel, stationsCount } from '#/lib/i18n'
import {
  SLOTS,
  dailyPrices,
  eveningDrop,
  latestStanding,
  priceExtremes,
  priceSpread,
  priceTicks,
  slotOf,
  stepStanding,
  weekPattern,
} from '#/lib/price-patterns'
import { medianGap } from '#/lib/pricing'
import { stationsQueryOptions } from '#/lib/stations.query'
import { cn } from '#/lib/utils'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type {
  PricePoint,
  RegionSummary,
  StationRecord,
  StationSummary,
} from '#/lib/history'
import type {
  DayPrices,
  PatternCell,
  PriceStep,
  Slot,
} from '#/lib/price-patterns'
import type { Fuel } from '#/lib/stations'

const TANK_LITRES = 50

/** What a difference in ¢/L comes to on a fill-up. */
const tankDollars = (cents: number, locale: string) =>
  m.history_tank({
    amount: formatDollars((Math.abs(cents) * TANK_LITRES) / 100, locale),
  })

const slotLabel = (slot: Slot) =>
  slot === 'day' ? m.history_reading_day() : m.history_reading_evening()

/** A price move, coloured like the map: green when cheaper, red when pricier. */
function Delta({ cents }: { cents: number }) {
  // Half a cent is a rounding of the median, not a move.
  const flat = Math.abs(cents) < 0.5
  const Icon = cents < 0 ? IconArrowDownRight : IconArrowUpRight
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 align-middle tabular-nums',
        flat
          ? 'text-muted-foreground'
          : cents < 0
            ? 'text-price-saving'
            : 'text-destructive',
      )}
    >
      {!flat && <Icon aria-hidden className="size-[1.1em]" />}
      {formatSignedCents(cents, getLocale())}
    </span>
  )
}

function Section({
  title,
  caption,
  children,
}: {
  title: string
  caption?: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <section className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {caption && <p className="text-sm text-muted-foreground">{caption}</p>}
      </div>
      {children}
    </section>
  )
}

/** A station's address, how fresh its prices are, and the way to the map. */
export function StationDetails({
  station,
  first,
  last,
  fuel,
}: Omit<StationSummary, 'checkedAt'> & { fuel: Fuel }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1 text-sm text-muted-foreground">
        <p>{station.address}</p>
        <StationUpdated station={station} first={first} last={last} />
      </div>
      <Button variant="outline" size="sm" asChild>
        <Link to="/map" search={{ station: station.id, fuel }}>
          <IconMapPin data-icon="inline-start" />
          {m.history_open_station()}
        </Link>
      </Button>
    </div>
  )
}

function StationUpdated({
  station,
  first,
  last,
}: Omit<StationSummary, 'checkedAt'>) {
  const now = useNow()
  if (station.seenAt < last) return <p>{m.history_station_gone()}</p>
  if (isStale(station.changedAt, station.seenAt))
    return (
      <StaleNotice
        changedAt={station.changedAt}
        seenAt={station.seenAt}
        trackedSince={first}
      />
    )
  const time = formatRelative(
    new Date(station.changedAt * 1000),
    getLocale(),
    now,
  )
  return (
    <p>
      {station.changedAt <= first
        ? m.prices_unchanged_since_start({ time })
        : m.prices_changed({ time })}
    </p>
  )
}

/** The latest price, whether that's low or high, and the period in numbers. */
export function Summary({
  points,
  steps,
  place,
  fuel,
  priceLabel,
}: {
  points: ReadonlyArray<PricePoint>
  /** A station's every price, more recent and precise than its readings. */
  steps?: ReadonlyArray<PriceStep>
  place: string
  fuel: Fuel
  priceLabel: string
}) {
  const locale = getLocale()
  const standing = steps ? stepStanding(steps) : latestStanding(points)
  if (!standing) return null
  const { latest, first, higher, total, level } = standing
  const drop = eveningDrop(dailyPrices(points))
  const time = steps
    ? formatHour(latest.at, locale)
    : slotLabel(slotOf(latest.at))
  const { low, high } = priceExtremes(steps ?? points)

  return (
    <div className="grid border lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="flex flex-col gap-3 p-5">
        <div className="text-sm">
          <h2 className="font-semibold">
            {place} · {fuelLabel(fuel)}
          </h2>
          <p className="text-muted-foreground">
            {priceLabel} · {formatDayTime(latest.at, locale)}
          </p>
        </div>
        <PumpPrice price={latest.price} unit className="text-6xl" />
        {level && (
          <p className="text-sm text-muted-foreground">
            <strong
              className={cn(
                'block font-semibold text-foreground',
                level === 'low' && 'text-price-saving',
                level === 'high' && 'text-destructive',
              )}
            >
              {level === 'low'
                ? m.history_level_low()
                : level === 'high'
                  ? m.history_level_high()
                  : m.history_level_usual()}
            </strong>
            {m.history_standing({
              count: higher,
              total,
              time,
            })}
          </p>
        )}
      </div>
      <dl className="grid divide-y border-t sm:grid-cols-3 sm:divide-x sm:divide-y-0 lg:border-t-0 lg:border-l">
        {first && (
          <Stat
            label={m.history_change_since({
              date: formatDay(first.at, locale),
            })}
            value={<Delta cents={medianGap(latest.price, first.price)} />}
          >
            {m.history_change_detail({
              price: formatPrice(first.price, locale),
              time,
            })}
          </Stat>
        )}
        {drop && (
          <Stat
            label={m.history_evening_gap()}
            value={<Delta cents={drop.typical} />}
          >
            {m.history_evening_detail({ lower: drop.lower, total: drop.total })}
            {drop.typical <= -0.5 && (
              <>
                <br />
                {tankDollars(drop.typical, locale)}
              </>
            )}
          </Stat>
        )}
        <Stat
          label={m.history_period_range()}
          value={`${formatPrice(low.price, locale)} – ${formatPrice(high.price, locale)}`}
        >
          {m.history_period_dates({
            low: formatDay(low.at, locale),
            high: formatDay(high.at, locale),
          })}
        </Stat>
      </dl>
    </div>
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
    <div className="flex min-w-0 flex-col gap-1 p-5">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-xl font-semibold tracking-tight whitespace-nowrap">
        {value}
      </dd>
      <dd className="text-xs text-muted-foreground">{children}</dd>
    </div>
  )
}

const SLOT_MARK = { day: 'bg-foreground', evening: 'bg-chart-line' } as const

/** Which colour is which reading, here and in the regions table. */
function SlotKey() {
  return (
    <div className="flex gap-5 text-sm">
      {SLOTS.map((slot) => (
        <span key={slot} className="flex items-center gap-2">
          <span aria-hidden className={cn('h-0.5 w-4', SLOT_MARK[slot])} />
          {slotLabel(slot)}
        </span>
      ))}
      <span className="ml-auto text-muted-foreground">¢/L</span>
    </div>
  )
}

/** The price day by day, with the same numbers as a table. */
export function TrendSection({
  points,
  place,
}: {
  points: ReadonlyArray<PricePoint>
  place: string
}) {
  const days = dailyPrices(points)
  return (
    <Section title={m.history_trend()}>
      <SlotKey />
      <TrendChart days={days} label={`${m.history_trend()}: ${place}`} />
      <Numbers>
        <DayTable days={days} />
      </Numbers>
    </Section>
  )
}

/** Every price a station posted, as a line and as a table. */
export function StationTrend({
  steps,
  place,
}: {
  steps: ReadonlyArray<PriceStep>
  place: string
}) {
  return (
    <Section title={m.history_steps()} caption={m.history_steps_caption()}>
      <StepChart steps={steps} label={`${m.history_steps()}: ${place}`} />
      <Numbers>
        <StepTable steps={steps} />
      </Numbers>
    </Section>
  )
}

/** A chart's numbers, behind a button. */
function Numbers({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <Button variant="outline" size="sm">
          {open ? m.history_numbers_hide() : m.history_numbers_show()}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-3 max-h-96 overflow-y-auto border">
        {children}
      </CollapsibleContent>
    </Collapsible>
  )
}

/** Latest first, each with its move from the price before it. */
function StepTable({ steps }: { steps: ReadonlyArray<PriceStep> }) {
  const locale = getLocale()
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{m.history_col_from()}</TableHead>
          <TableHead className="text-right">{m.history_pump_price()}</TableHead>
          <TableHead className="text-right">{m.history_col_change()}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {steps
          .map((step, i) => {
            const before = steps.at(i - 1)?.price
            return (
              <TableRow key={step.at}>
                <TableCell>{formatDayTime(step.at, locale)}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {step.price == null ? '—' : formatPrice(step.price, locale)}
                </TableCell>
                <TableCell className="text-right">
                  {i === 0 || before == null || step.price == null ? (
                    '—'
                  ) : (
                    <Delta cents={medianGap(step.price, before)} />
                  )}
                </TableCell>
              </TableRow>
            )
          })
          .reverse()}
      </TableBody>
    </Table>
  )
}

function DayTable({ days }: { days: ReadonlyArray<DayPrices> }) {
  const locale = getLocale()
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{m.history_col_date()}</TableHead>
          {SLOTS.map((slot) => (
            <TableHead key={slot} className="text-right">
              {slotLabel(slot)}
            </TableHead>
          ))}
          <TableHead className="text-right">
            {m.history_col_difference()}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {[...days].reverse().map((d) => (
          <TableRow key={d.at}>
            <TableCell>{formatDay(d.at, locale)}</TableCell>
            {SLOTS.map((slot) => (
              <TableCell key={slot} className="text-right tabular-nums">
                {d[slot] == null ? '—' : formatPrice(d[slot], locale)}
              </TableCell>
            ))}
            <TableCell className="text-right">
              {d.day == null || d.evening == null ? (
                '—'
              ) : (
                <Delta cents={medianGap(d.evening, d.day)} />
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

/** A moment this far below its week's average, this often, is worth the wait. */
const WORTH_CENTS = 1
const RELIABLE = 0.75

/** How each reading of the week usually compares, and the one to wait for. */
export function WeekSection({ points }: { points: ReadonlyArray<PricePoint> }) {
  const pattern = weekPattern(points)
  if (!pattern)
    return (
      <Section title={m.history_week()} caption={m.history_week_short()}>
        {null}
      </Section>
    )
  const best = pattern.reduce((a, b) => (b.average < a.average ? b : a))
  const worst = pattern.reduce((a, b) => (b.average > a.average ? b : a))
  const reliable =
    best.average <= -WORTH_CENTS && best.below >= best.weeks * RELIABLE
  return (
    <Section
      title={m.history_week()}
      caption={m.history_week_caption({
        weeks: Math.max(...pattern.map((c) => c.weeks)),
      })}
    >
      {reliable ? (
        <div className="grid grid-cols-2 gap-4">
          <Moment title={m.history_week_best()} cell={best}>
            {m.history_week_count_below({
              count: best.below,
              total: best.weeks,
            })}
          </Moment>
          <Moment title={m.history_week_worst()} cell={worst}>
            {m.history_week_count_above({
              count: worst.above,
              total: worst.weeks,
            })}
          </Moment>
        </div>
      ) : (
        <p className="text-sm">{m.history_week_flat()}</p>
      )}
      <WeekGrid pattern={pattern} />
    </Section>
  )
}

function Moment({
  title,
  cell,
  children,
}: {
  title: string
  cell: PatternCell
  children: React.ReactNode
}) {
  const locale = getLocale()
  const day = formatWeekday(cell.weekday, locale)
  return (
    <div className="flex min-w-0 flex-col gap-0.5 text-sm">
      <p className="text-muted-foreground">{title}</p>
      <p className="font-semibold">
        {m.history_week_moment({
          day: day[0].toUpperCase() + day.slice(1),
          time: slotLabel(cell.slot),
        })}
      </p>
      <p>
        <Delta cents={cell.average} />
      </p>
      <p className="text-xs text-muted-foreground">{children}</p>
    </div>
  )
}

function WeekGrid({ pattern }: { pattern: ReadonlyArray<PatternCell> }) {
  const locale = getLocale()
  // Below a cent either way the colour stays faint, however flat the week.
  const extent = Math.max(3, ...pattern.map((c) => Math.abs(c.average)))
  return (
    <table className="w-full table-fixed border-separate border-spacing-0.5 text-center text-xs tabular-nums">
      <thead>
        <tr>
          <td className="w-12" />
          {Array.from({ length: 7 }, (_, weekday) => (
            <th
              key={weekday}
              scope="col"
              className="pb-1 font-medium text-muted-foreground"
            >
              {formatWeekday(weekday, locale, 'short')}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {SLOTS.map((slot) => (
          <tr key={slot}>
            <th
              scope="row"
              className="text-left font-medium whitespace-nowrap text-muted-foreground"
            >
              {slotLabel(slot)}
            </th>
            {pattern
              .filter((c) => c.slot === slot)
              .map((c) => (
                <td
                  key={c.weekday}
                  className="h-12 font-medium"
                  style={{
                    background: `color-mix(in oklab, var(${c.average < 0 ? '--tier-0' : '--tier-4'}) ${Math.round((Math.abs(c.average) / extent) * 45)}%, var(--muted))`,
                  }}
                >
                  {formatSignedCents(c.average, locale).replace(/\s?¢$/, '')}
                </td>
              ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** The place against Quebec, or a station against its region, day by day. */
export function CompareSection({
  points,
  reference,
}: {
  points: ReadonlyArray<PricePoint>
  reference: string
}) {
  const days = dailyPrices(points)
  const gaps = days.flatMap((d) => d.gap ?? [])
  if (!gaps.length) return null
  const average =
    Math.round((gaps.reduce((a, b) => a + b, 0) / gaps.length) * 10) / 10
  const title = m.history_compare({ place: reference })
  const counts = {
    below: gaps.filter((g) => g < -0.04).length,
    total: gaps.length,
  }
  const amount = formatCents(average, getLocale())
  return (
    <Section
      title={title}
      caption={
        average === 0
          ? m.history_compare_same(counts)
          : average < 0
            ? m.history_compare_below({ amount, ...counts })
            : m.history_compare_above({ amount, ...counts })
      }
    >
      <GapChart days={days} label={title} />
    </Section>
  )
}

/** Too few stations for a shape: their range says it all. */
const SPREAD_STATIONS = 12

/** How today's prices spread across stations, from the live feed. */
export function SpreadSection({
  fuel,
  region,
  city,
  price,
}: {
  fuel: Fuel
  region?: string
  city?: string
  /** The station being shown, marked among its region's. */
  price?: number
}) {
  const locale = getLocale()
  // A station's page is about the station, but this is about its region.
  const title =
    price != null && region
      ? `${m.history_spread()} · ${region}`
      : m.history_spread()
  const { data, isPending } = useQuery(stationsQueryOptions)
  if (isPending)
    return (
      <Section title={title}>
        <Skeleton className="h-52 w-full" />
      </Section>
    )
  const stations = city
    ? groupCities(data?.stations ?? []).get(city)?.stations
    : data?.stations.filter((s) => !region || s.region === region)
  const prices = stations?.flatMap((s) => s.prices[fuel] ?? []) ?? []
  if (!prices.length)
    return (
      <Section title={title} caption={m.error_loading()}>
        {null}
      </Section>
    )

  const spread = priceSpread(prices)
  if (prices.length < SPREAD_STATIONS)
    return (
      <Section
        title={title}
        caption={m.history_spread_few({
          low: formatPrice(spread.min, locale),
          high: formatPrice(spread.max, locale),
          count: stationsCount(prices.length),
        })}
      >
        {null}
      </Section>
    )
  const saving = medianGap(spread.median, spread.cheap)
  const counts = {
    count: spread.cheapCount,
    total: spread.total,
    price: formatPrice(spread.cheap, locale),
  }
  const caption =
    saving > 0
      ? `${m.history_spread_cheap({ ...counts, amount: formatCents(saving, locale) })} ${tankDollars(saving, locale)}.`
      : m.history_spread_same(counts)
  return (
    <Section title={title} caption={caption}>
      <SpreadChart spread={spread} price={price} label={title} />
      <p className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-2.5 bg-price-saving" />
          {m.history_spread_key({ price: formatPrice(spread.cheap, locale) })}
        </span>
        {price != null && (
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 bg-chart-line" />
            {m.history_this_station()}
          </span>
        )}
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="h-3 border-l-[1.5px] border-dashed border-foreground"
          />
          {m.history_spread_median({
            price: formatPrice(spread.median, locale),
          })}
        </span>
        {spread.outside > 0 && (
          <span>
            {m.history_spread_outside({ count: stationsCount(spread.outside) })}
          </span>
        )}
      </p>
    </Section>
  )
}

/** A median of fewer stations can sit far off and flatten everyone else's scale. */
const SCALE_STATIONS = 40

/** Every region on one scale: morning, evening, and its move over the period. */
export function RegionSection({
  regions,
  selected,
}: {
  regions: ReadonlyArray<RegionSummary>
  selected?: string
}) {
  const locale = getLocale()
  const pickPlace = usePickPlace()
  if (!regions.some((r) => r.count >= SCALE_STATIONS)) return null
  const ticks = priceTicks(
    regions
      .filter((r) => r.count >= SCALE_STATIONS)
      .flatMap((r) => [r.day ?? [], r.evening ?? []].flat()),
  )
  const from = ticks[0]
  const to = ticks[ticks.length - 1]
  const x = (price: number) => `${((price - from) / (to - from)) * 100}%`
  const pick = (region: string) =>
    pickPlace({ region: region === QUEBEC ? undefined : region })

  return (
    <Section title={m.history_regions()} caption={m.history_regions_readings()}>
      <SlotKey />
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{m.history_region()}</TableHead>
            <TableHead aria-hidden className="hidden w-1/2 px-4 md:table-cell">
              <div className="relative h-4">
                {ticks.map((tick) => (
                  <span
                    key={tick}
                    className="absolute -translate-x-1/2 font-normal text-muted-foreground tabular-nums"
                    style={{ left: x(tick) }}
                  >
                    {tick}
                  </span>
                ))}
              </div>
            </TableHead>
            {SLOTS.map((slot) => (
              <TableHead key={slot} className="text-right">
                {slotLabel(slot)}
              </TableHead>
            ))}
            <TableHead className="text-right">
              {m.history_col_change()}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {regions.map((r) => (
            <TableRow
              key={r.region}
              data-state={r.region === selected ? 'selected' : undefined}
              className="cursor-pointer"
              onClick={() => void pick(r.region)}
            >
              <TableCell className="max-w-32 sm:max-w-52">
                <button
                  type="button"
                  aria-pressed={r.region === selected}
                  className={cn(
                    'block w-full truncate text-left outline-none focus-visible:underline',
                    r.region === QUEBEC ? 'font-semibold' : 'font-medium',
                  )}
                  onClick={(e) => {
                    e.stopPropagation()
                    void pick(r.region)
                  }}
                >
                  {r.region || m.whole_province()}
                </button>
              </TableCell>
              <TableCell aria-hidden className="hidden px-4 py-0 md:table-cell">
                <Dumbbell day={r.day} evening={r.evening} ticks={ticks} x={x} />
              </TableCell>
              {SLOTS.map((slot) => (
                <TableCell key={slot} className="text-right tabular-nums">
                  {r[slot] == null ? '—' : formatPrice(r[slot], locale)}
                </TableCell>
              ))}
              <TableCell className="text-right">
                {r.start == null ? (
                  '—'
                ) : (
                  <Delta cents={medianGap(r.median, r.start)} />
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Section>
  )
}

function Dumbbell({
  day,
  evening,
  ticks,
  x,
}: {
  day: number | null
  evening: number | null
  ticks: ReadonlyArray<number>
  x: (price: number) => string
}) {
  const same = day != null && evening != null && medianGap(day, evening) === 0
  const highest = Math.max(day ?? 0, evening ?? 0)
  const lowest = Math.min(day ?? Infinity, evening ?? Infinity)
  const above = highest > ticks[ticks.length - 1]
  if (above || lowest < ticks[0])
    return (
      <div className="flex h-9 items-center text-muted-foreground">
        {above ? (
          <IconChevronsRight className="ml-auto size-4" />
        ) : (
          <IconChevronsLeft className="size-4" />
        )}
      </div>
    )
  return (
    <div className="relative h-9">
      {ticks.map((tick) => (
        <span
          key={tick}
          className="absolute inset-y-0 w-px bg-border"
          style={{ left: x(tick) }}
        />
      ))}
      {day != null && evening != null && (
        <span
          className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-muted-foreground/50"
          style={{
            left: x(Math.min(day, evening)),
            right: `calc(100% - ${x(Math.max(day, evening))})`,
          }}
        />
      )}
      {day != null && (
        <span
          className="absolute top-1/2 size-3 -translate-1/2 rounded-full bg-foreground"
          style={{ left: x(day) }}
        />
      )}
      {evening != null && (
        <span
          className={cn(
            'absolute top-1/2 -translate-1/2 rounded-full bg-chart-line',
            // Unchanged since the morning: both colours stay visible.
            same ? 'size-1.5' : 'size-3',
          )}
          style={{ left: x(evening) }}
        />
      )}
    </div>
  )
}

/** Stations whose prices sat unchanged for STALE_DAYS or more. */
export function StaleList({ fuel, region }: { fuel: Fuel; region?: string }) {
  const { data } = useSuspenseQuery(staleListQueryOptions(region))
  if (data.total === 0) return null

  return (
    <Collapsible className="border-t pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          <strong className="font-semibold">
            {m.history_stale_count({ count: stationsCount(data.total) })}
          </strong>
          <span className="block text-muted-foreground">
            {m.stale_list_caption({ days: STALE_DAYS })}
          </span>
        </p>
        <CollapsibleTrigger asChild>
          <Button variant="outline" size="sm">
            {m.history_stale_show()}
          </Button>
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent className="mt-4">
        <ul className="flex flex-col divide-y border-y">
          {data.stations.map((s) => (
            <StaleRow key={s.id} station={s} fuel={fuel} showRegion={!region} />
          ))}
        </ul>
        {data.total > data.stations.length && (
          <p className="mt-3 text-xs text-muted-foreground">
            {m.stale_more({ count: data.total - data.stations.length })}
          </p>
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}

function StaleRow({
  station,
  fuel,
  showRegion,
}: {
  station: StationRecord
  fuel: Fuel
  showRegion: boolean
}) {
  const pickPlace = usePickPlace()
  const price = station.prices[fuel]
  return (
    <li>
      <button
        type="button"
        onClick={() => void pickPlace({ station: station.id })}
        className="flex w-full items-center gap-3 py-2.5 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {station.brand ?? station.name}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {station.city || station.address}
            {showRegion && ` · ${station.region}`}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="text-base font-semibold text-muted-foreground tabular-nums">
            {price == null ? '—' : formatPrice(price, getLocale())}
          </span>
          <StaleTag days={unchangedDays(station.changedAt, station.seenAt)} />
        </span>
      </button>
    </li>
  )
}
