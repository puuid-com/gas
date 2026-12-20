import { useId } from 'react'
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
  usePlotArea,
  useYAxisScale,
} from 'recharts'
import { ChartContainer, ChartTooltip } from '#/components/ui/chart'
import {
  formatCents,
  formatCompact,
  formatDay,
  formatDayTime,
  formatHour,
  formatPrice,
  formatSignedCents,
  formatWeekday,
} from '#/lib/format'
import { DAY } from '#/lib/history'
import { dailyGap, dailyHistogram } from '#/lib/price-analysis'
import { clock, levelOf, priceTicks } from '#/lib/price-patterns'
import { formatCount, stationsCount } from '#/lib/i18n'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { PricePoint } from '#/lib/history'
import type {
  DayPrices,
  HourPrices,
  Jump,
  Level,
  Levels,
  Spread,
} from '#/lib/price-patterns'

/** Charts over the same days share their frame, so their dates line up. */
const Y_WIDTH = 36
const MARGIN = { top: 24, right: 44, bottom: 0, left: 0 }
const HALO =
  'fill-foreground text-xs font-semibold [paint-order:stroke] stroke-background [stroke-width:4px]'
const QUIET_AXIS = { tickLine: false, axisLine: false } as const

const LEVEL_FILL: Record<Level, string> = {
  low: 'var(--tier-0)',
  usual: 'var(--tier-2)',
  high: 'var(--tier-4)',
}

/**
 * Paints whatever uses it by price, not by position in the shape: green up to
 * the low price, red from the high one, gray between.
 */
function LevelPaint({
  id,
  levels,
  line = false,
}: {
  id: string
  levels: Levels
  /** Paints a line, which is as wide above its price as below. */
  line?: boolean
}) {
  const plot = usePlotArea()
  const y = useYAxisScale()
  if (!plot || !y) return null
  // Without enough history to have levels, all of it is gray.
  const known = Number.isFinite(levels.low)
  const high = known ? y(levels.high)! : -Infinity
  const low = known ? y(levels.low)! : Infinity
  // One resting on a limit is past it: it takes the colour whole.
  const reach = line ? Math.min(2, (low - high) / 4) : 0
  const share = (px: number) =>
    Math.min(1, Math.max(0, (px - plot.y) / plot.height))
  const [highEnd, lowStart] = [share(high + reach), share(low - reach)]
  return (
    <defs>
      <linearGradient
        id={id}
        gradientUnits="userSpaceOnUse"
        x1={0}
        x2={0}
        y1={plot.y}
        y2={plot.y + plot.height}
      >
        <stop offset={highEnd} stopColor={LEVEL_FILL.high} />
        <stop offset={highEnd} stopColor={LEVEL_FILL.usual} />
        <stop offset={lowStart} stopColor={LEVEL_FILL.usual} />
        <stop offset={lowStart} stopColor={LEVEL_FILL.low} />
      </linearGradient>
    </defs>
  )
}

/** Below this, cents of nothing would look like a swing. */
const AXIS_CENTS = 4

/** Axis values around these prices. */
function priceAxis(prices: ReadonlyArray<number>) {
  const [low, high] = [Math.min(...prices), Math.max(...prices)]
  const room = Math.max(0, AXIS_CENTS - (high - low)) / 2
  return priceTicks([low - room, high + room])
}

interface Row {
  label: string
  value: string
  mark?: string
}

function Readout({ title, rows }: { title: string; rows: Array<Row> }) {
  return (
    <div className="grid min-w-40 gap-1.5 border bg-background p-3 text-xs shadow-sm">
      <p className="text-muted-foreground">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex items-center gap-2">
          {row.mark && <span aria-hidden className={`size-2 ${row.mark}`} />}
          <span className="text-muted-foreground">{row.label}</span>
          <strong className="ml-auto pl-3 font-semibold tabular-nums">
            {row.value}
          </strong>
        </p>
      ))}
    </div>
  )
}

/** The latest price, at the end of whatever is drawn. */
const nowDot = (x: number, price: number, levels: Levels, locale: string) => (
  <ReferenceDot
    x={x}
    y={price}
    r={5}
    fill={LEVEL_FILL[levelOf(price, levels)]}
    stroke="var(--background)"
    strokeWidth={2}
    label={{
      value: formatPrice(price, locale),
      position: 'right',
      offset: 8,
      className: HALO,
    }}
  />
)

/** Every day when they fit, else evenly spaced ones, the latest always shown. */
function dayTicks(days: ReadonlyArray<DayPrices>) {
  const step = Math.max(1, Math.ceil((days.length - 1) / 6))
  return days
    .filter((_, i) => (days.length - 1 - i) % step === 0)
    .map((d) => d.at)
}

/** The axis under a chart with one band per day. */
const dayAxis = (days: ReadonlyArray<DayPrices>, locale: string) => ({
  ...QUIET_AXIS,
  dataKey: 'at',
  ticks: dayTicks(days),
  interval: 'preserveStartEnd' as const,
  minTickGap: 14,
  tickMargin: 8,
  tickFormatter: (at: number) => formatDay(at, locale),
})

/** A day's own name, or the week it starts. */
const daysLabel = (at: number, weekly: boolean, locale: string) =>
  weekly
    ? m.history_week_of({ date: formatDay(at, locale) })
    : `${formatWeekday((new Date(at * 1000).getUTCDay() + 6) % 7, locale, 'short')} ${formatDay(at, locale)}`

const TREND_HEIGHT = 'aspect-auto h-56 w-full sm:h-72'
const TREND_MARGIN = { ...MARGIN, right: 20 }

/** Daily means and the full spread of checks, never a smoothed pump price. */
export function RangeChart({
  days,
  jumps,
  reference,
  label,
}: {
  days: ReadonlyArray<DayPrices>
  jumps: ReadonlyArray<Jump>
  reference?: string
  label: string
}) {
  const locale = getLocale()
  const ticks = priceAxis(
    days.flatMap((d) => [d.low, d.high, d.reference].filter((v) => v != null)),
  )
  const last = days[days.length - 1]
  const visibleJumps = jumps.filter(
    (j) => j.at >= days[0].at && j.at <= last.at,
  )
  const largest = Math.max(...visibleJumps.map((j) => j.rise))
  const data = days.map((d) => ({
    ...d,
    range: d.low == null || d.high == null ? null : [d.low, d.high],
  }))
  return (
    <ChartContainer
      config={{}}
      role="figure"
      aria-label={label}
      className={TREND_HEIGHT}
    >
      <ComposedChart accessibilityLayer data={data} margin={TREND_MARGIN}>
        <CartesianGrid vertical={false} />
        <XAxis {...dayAxis(days, locale)} />
        <YAxis
          {...QUIET_AXIS}
          width={Y_WIDTH}
          domain={[ticks[0], ticks[ticks.length - 1]]}
          ticks={ticks}
        />
        <ChartTooltip
          content={({ active, payload }) => {
            const d = payload[0]?.payload as DayPrices | undefined
            if (!active || d?.average == null) return null
            const rows: Array<Row> = [
              {
                label: m.history_daily_mean(),
                value: formatPrice(d.average, locale),
                mark: 'bg-chart-line',
              },
              {
                label: m.history_low_high(),
                value: `${formatPrice(d.low!, locale)} – ${formatPrice(d.high!, locale)}`,
              },
            ]
            if (reference && d.reference != null) {
              rows.push(
                {
                  label: reference,
                  value: formatPrice(d.reference, locale),
                  mark: 'bg-muted-foreground',
                },
                {
                  label: m.history_gap(),
                  value: formatSignedCents(dailyGap(d)!, locale),
                },
              )
            }
            const jump = visibleJumps.find((j) => j.at === d.at)
            if (jump)
              rows.push({
                label: m.history_jump(),
                value: formatSignedCents(jump.rise, locale),
              })
            rows.push({
              label: m.history_checks(),
              value: formatCount(d.checks),
            })
            return (
              <Readout title={daysLabel(d.at, false, locale)} rows={rows} />
            )
          }}
        />
        <Area
          dataKey="range"
          fill="var(--chart-line)"
          fillOpacity={0.14}
          stroke="none"
          activeDot={false}
          isAnimationActive={false}
        />
        {reference && (
          <Line
            dataKey="reference"
            stroke="var(--muted-foreground)"
            strokeDasharray="5 4"
            strokeWidth={1.5}
            dot={false}
            activeDot={{ r: 3 }}
            isAnimationActive={false}
          />
        )}
        <Line
          dataKey="average"
          stroke="var(--chart-line)"
          strokeWidth={2.5}
          dot={
            days.length <= 35
              ? { r: 2, fill: 'var(--chart-line)', strokeWidth: 0 }
              : false
          }
          activeDot={{ r: 4 }}
          isAnimationActive={false}
        />
        {last.average != null && (
          <ReferenceDot
            x={last.at}
            y={last.average}
            r={5}
            stroke="var(--background)"
            strokeWidth={2}
            fill="var(--chart-line)"
          />
        )}
        {days.length <= 90 &&
          visibleJumps.map((jump) => {
            const day = days.find((d) => d.at === jump.at)
            if (day?.high == null) return null
            return (
              <ReferenceDot
                key={jump.at}
                x={jump.at}
                y={day.high}
                r={0}
                label={{
                  value: formatSignedCents(jump.rise, locale),
                  position: 'top',
                  offset: 7,
                  className:
                    jump.rise === largest ? HALO : `${HALO} max-sm:hidden`,
                }}
              />
            )
          })}
      </ComposedChart>
    </ChartContainer>
  )
}

/** The difference of same-day averages: negative means a saving. */
export function GapChart({
  days,
  label,
}: {
  days: ReadonlyArray<DayPrices>
  label: string
}) {
  const locale = getLocale()
  const data = days.map((d) => ({ ...d, gap: dailyGap(d) }))
  const ticks = priceAxis([0, ...data.flatMap((d) => d.gap ?? [])])
  return (
    <ChartContainer
      config={{}}
      role="figure"
      aria-label={label}
      className={TREND_HEIGHT}
    >
      <BarChart
        accessibilityLayer
        data={data}
        margin={TREND_MARGIN}
        barCategoryGap="12%"
      >
        <CartesianGrid vertical={false} />
        <XAxis {...dayAxis(days, locale)} />
        <YAxis
          {...QUIET_AXIS}
          width={Y_WIDTH}
          domain={[ticks[0], ticks[ticks.length - 1]]}
          ticks={ticks}
          tickFormatter={(v: number) =>
            v > 0 ? `+${v}` : String(v).replace('-', '−')
          }
        />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)' }}
          content={({ active, payload }) => {
            const d = payload[0]?.payload as (typeof data)[number] | undefined
            if (!active || d?.gap == null) return null
            return (
              <Readout
                title={daysLabel(d.at, false, locale)}
                rows={[
                  {
                    label: m.history_gap(),
                    value: formatSignedCents(d.gap, locale),
                  },
                  {
                    label: m.history_daily_mean(),
                    value: formatPrice(d.average!, locale),
                  },
                  {
                    label: m.history_benchmark(),
                    value: formatPrice(d.reference!, locale),
                  },
                ]}
              />
            )
          }}
        />
        <Bar dataKey="gap" maxBarSize={40} isAnimationActive={false}>
          {data.map((d) => (
            <Cell
              key={d.at}
              fill={d.gap! < 0 ? LEVEL_FILL.low : LEVEL_FILL.high}
            />
          ))}
        </Bar>
        <ReferenceLine y={0} stroke="var(--foreground)" />
        {data
          .filter((d) => d.gap === 0)
          .map((d) => (
            <ReferenceDot
              key={d.at}
              x={d.at}
              y={0}
              r={2.5}
              stroke="none"
              fill={LEVEL_FILL.usual}
            />
          ))}
      </BarChart>
    </ChartContainer>
  )
}

/** No trimmed tails: every day shown in the table contributes to one bin. */
export function DistributionChart({
  days,
  label,
}: {
  days: ReadonlyArray<DayPrices>
  label: string
}) {
  const locale = getLocale()
  const bins = dailyHistogram(days)
  const latest = days[days.length - 1].average
  const ticks = priceTicks([0, ...bins.map((b) => b.count)])
  return (
    <ChartContainer
      config={{}}
      role="figure"
      aria-label={label}
      className={TREND_HEIGHT}
    >
      <BarChart
        accessibilityLayer
        data={bins}
        margin={TREND_MARGIN}
        barCategoryGap="6%"
      >
        <CartesianGrid vertical={false} />
        <XAxis
          {...QUIET_AXIS}
          dataKey="low"
          tickMargin={8}
          minTickGap={14}
          tickFormatter={(v: number) => formatPrice(v, locale)}
        />
        <YAxis
          {...QUIET_AXIS}
          width={Y_WIDTH}
          domain={[0, ticks[ticks.length - 1]]}
          ticks={ticks}
        />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)' }}
          content={({ active, payload }) => {
            const bin = payload[0]?.payload as (typeof bins)[number] | undefined
            if (!active || !bin) return null
            const title =
              bin.low === bin.high
                ? formatCents(bin.low, locale)
                : `${formatPrice(bin.low, locale)}–${formatCents(bin.high, locale)}`
            return (
              <Readout
                title={title}
                rows={[
                  { label: m.history_days(), value: formatCount(bin.count) },
                ]}
              />
            )
          }}
        />
        <Bar dataKey="count" maxBarSize={64} isAnimationActive={false}>
          {bins.map((b) => (
            <Cell
              key={b.low}
              fill={
                latest != null && latest >= b.low && latest <= b.high
                  ? 'var(--chart-line)'
                  : 'var(--muted-foreground)'
              }
            />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}

/** Seven whole days, check by check. */
export function WeekChart({
  points,
  days,
  reference,
  label,
}: {
  points: ReadonlyArray<PricePoint>
  /** The days to show. */
  days: ReadonlyArray<DayPrices>
  reference?: string
  label: string
}) {
  const locale = getLocale()
  const from = days[0].at - DAY / 2
  // Days drawn as equal bands, like the chart of moves underneath.
  const data = points.flatMap((p) => {
    const { noon, progress } = clock(p.at)
    return noon < days[0].at
      ? []
      : [{ ...p, x: noon - DAY / 2 + progress * DAY }]
  })
  const ticks = priceAxis(
    data.flatMap((p) => [p.price, (reference && p.reference) || p.price]),
  )
  const last = data[data.length - 1]
  return (
    <ChartContainer
      config={{}}
      role="figure"
      aria-label={label}
      className={TREND_HEIGHT}
    >
      <LineChart accessibilityLayer data={data} margin={TREND_MARGIN}>
        <CartesianGrid
          verticalValues={days.map((d) => d.at - DAY / 2)}
          syncWithTicks={false}
        />
        <XAxis
          {...dayAxis(days, locale)}
          dataKey="x"
          type="number"
          domain={[from, from + days.length * DAY]}
        />
        <YAxis
          {...QUIET_AXIS}
          width={Y_WIDTH}
          domain={[ticks[0], ticks[ticks.length - 1]]}
          ticks={ticks}
        />
        <ChartTooltip
          content={({ active, payload }) => {
            const p = payload[0]?.payload as PricePoint | undefined
            if (!active || !p) return null
            const rows: Array<Row> = [
              {
                label: m.history_price(),
                value: formatPrice(p.price, locale),
                mark: 'bg-chart-line',
              },
            ]
            if (reference && p.reference != null)
              rows.push({
                label: reference,
                value: formatPrice(p.reference, locale),
                mark: 'bg-muted-foreground',
              })
            return <Readout title={formatDayTime(p.at, locale)} rows={rows} />
          }}
        />
        {reference && (
          <Line
            dataKey="reference"
            type="stepAfter"
            stroke="var(--muted-foreground)"
            strokeWidth={1.5}
            strokeDasharray="5 3"
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
        )}
        <Line
          dataKey="price"
          type="stepAfter"
          stroke="var(--chart-line)"
          strokeWidth={2.5}
          strokeLinejoin="round"
          dot={false}
          activeDot={{ r: 4, fill: 'var(--foreground)' }}
          isAnimationActive={false}
        />
        <ReferenceDot
          x={last.x}
          y={last.price}
          r={5}
          fill="var(--chart-line)"
          stroke="var(--background)"
          strokeWidth={2}
        />
      </LineChart>
    </ChartContainer>
  )
}

/** How many times stations raised their price each day, and cut it below. */
export function MovesChart({
  days,
  weekly,
  label,
}: {
  days: ReadonlyArray<DayPrices>
  weekly: boolean
  label: string
}) {
  const locale = getLocale()
  return (
    <ChartContainer
      config={{}}
      role="figure"
      aria-label={label}
      className="aspect-auto h-32 w-full"
    >
      <BarChart
        accessibilityLayer
        data={days.map((d) => ({ ...d, cuts: d.cut == null ? null : -d.cut }))}
        margin={{ ...MARGIN, top: 8 }}
        barCategoryGap="15%"
        stackOffset="sign"
      >
        <XAxis {...dayAxis(days, locale)} />
        <YAxis
          {...QUIET_AXIS}
          width={Y_WIDTH}
          tickCount={3}
          tickFormatter={(v: number) => formatCompact(Math.abs(v), locale)}
        />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
          content={({ active, payload }) => {
            const d = payload[0]?.payload as DayPrices | undefined
            if (!active || d?.raised == null || d.cut == null) return null
            return (
              <Readout
                title={daysLabel(d.at, weekly, locale)}
                rows={[
                  {
                    label: m.history_raised(),
                    value: formatCount(d.raised),
                    mark: 'bg-tier-4',
                  },
                  {
                    label: m.history_cut(),
                    value: formatCount(d.cut),
                    mark: 'bg-tier-0',
                  },
                ]}
              />
            )
          }}
        />
        <Bar
          dataKey="raised"
          stackId="moves"
          maxBarSize={18}
          fill={LEVEL_FILL.high}
          isAnimationActive={false}
        />
        <Bar
          dataKey="cuts"
          stackId="moves"
          maxBarSize={18}
          fill={LEVEL_FILL.low}
          isAnimationActive={false}
        />
        <ReferenceLine y={0} stroke="var(--muted-foreground)" />
      </BarChart>
    </ChartContainer>
  )
}

/** Today's price through the day, over where it usually sits at each hour. */
export function HourChart({
  hours,
  levels,
  label,
}: {
  hours: ReadonlyArray<HourPrices>
  levels: Levels
  label: string
}) {
  const locale = getLocale()
  const paint = useId()
  const ticks = priceAxis(
    hours.flatMap((h) =>
      [h.today, h.yesterday, ...(h.usual ?? [])].flatMap((v) => v ?? []),
    ),
  )
  const now = hours.filter((h) => h.today != null).at(-1)
  const hourName = (hour: number) => formatHour(hour, locale)
  return (
    <ChartContainer
      config={{}}
      role="figure"
      aria-label={label}
      className="aspect-auto h-64 w-full"
    >
      <ComposedChart accessibilityLayer data={[...hours]} margin={MARGIN}>
        <LevelPaint id={paint} levels={levels} line />
        <CartesianGrid vertical={false} />
        <XAxis
          {...QUIET_AXIS}
          dataKey="hour"
          ticks={[0, 6, 12, 18, 23]}
          interval={0}
          tickMargin={8}
          tickFormatter={hourName}
        />
        <YAxis
          {...QUIET_AXIS}
          width={Y_WIDTH}
          domain={[ticks[0], ticks[ticks.length - 1]]}
          ticks={ticks}
        />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
          content={({ active, payload }) => {
            const h = payload[0]?.payload as HourPrices | undefined
            if (!active || !h) return null
            const rows: Array<Row> = []
            if (h.today != null)
              rows.push({
                label: m.history_today(),
                value: formatPrice(h.today, locale),
              })
            if (h.yesterday != null)
              rows.push({
                label: m.history_yesterday(),
                value: formatPrice(h.yesterday, locale),
              })
            if (h.usual)
              rows.push({
                label: m.history_hour_usual(),
                value: h.usual.map((v) => formatPrice(v, locale)).join(' – '),
              })
            return rows.length ? (
              <Readout title={hourName(h.hour)} rows={rows} />
            ) : null
          }}
        />
        <Bar
          dataKey="usual"
          maxBarSize={16}
          minPointSize={4}
          fill="var(--muted-foreground)"
          fillOpacity={0.25}
          isAnimationActive={false}
        />
        <Line
          dataKey="yesterday"
          stroke="var(--muted-foreground)"
          strokeWidth={1}
          dot={false}
          connectNulls
          isAnimationActive={false}
        />
        <Line
          dataKey="today"
          stroke={`url(#${paint})`}
          strokeWidth={2.5}
          strokeLinejoin="round"
          dot={false}
          connectNulls
          isAnimationActive={false}
        />
        {now?.today != null && nowDot(now.hour, now.today, levels, locale)}
      </ComposedChart>
    </ChartContainer>
  )
}

/** Every slide since its jump, the one going on now in front. */
export function SlideChart({
  jumps,
  label,
}: {
  jumps: ReadonlyArray<Jump>
  label: string
}) {
  const locale = getLocale()
  const past = jumps.slice(0, -1)
  const current = jumps[jumps.length - 1]
  const length = Math.max(...jumps.map((j) => j.slide.length))
  const ticks = priceTicks(jumps.flatMap((j) => j.slide))
  const signed = (v: number) => (v > 0 ? `+${v}` : String(v).replace('-', '−'))
  return (
    <ChartContainer
      config={{}}
      role="figure"
      aria-label={label}
      className="aspect-auto h-64 w-full"
    >
      <LineChart
        accessibilityLayer
        data={Array.from({ length }, (_, day) => ({ day }))}
        margin={{ ...MARGIN, right: 56 }}
      >
        <CartesianGrid vertical={false} />
        <XAxis
          {...QUIET_AXIS}
          dataKey="day"
          tickMargin={8}
          minTickGap={24}
          tickFormatter={(day: number) =>
            day ? m.stale_days({ days: day }) : m.history_jump()
          }
        />
        <YAxis
          {...QUIET_AXIS}
          width={Y_WIDTH}
          domain={[ticks[0], ticks[ticks.length - 1]]}
          ticks={ticks}
          tickFormatter={signed}
        />
        <ChartTooltip
          content={({ active, payload }) => {
            const day = (payload[0]?.payload as { day: number } | undefined)
              ?.day
            if (!active || !day) return null
            const rows = [...jumps].reverse().flatMap((j) => {
              const change = j.slide.at(day)
              return change == null
                ? []
                : [
                    {
                      label: formatDay(j.at, locale),
                      value: formatSignedCents(change, locale),
                      mark:
                        j === current ? 'bg-foreground' : 'bg-muted-foreground',
                    },
                  ]
            })
            return (
              <Readout
                title={m.history_days_after({ days: day })}
                rows={rows}
              />
            )
          }}
        />
        {past.map((jump) => (
          <Line
            key={jump.at}
            dataKey={({ day }: { day: number }) => jump.slide.at(day)}
            stroke="var(--muted-foreground)"
            strokeOpacity={0.6}
            strokeWidth={1.5}
            dot={false}
            activeDot={{ r: 3 }}
            isAnimationActive={false}
          />
        ))}
        <Line
          dataKey={({ day }: { day: number }) => current.slide.at(day)}
          stroke="var(--foreground)"
          strokeWidth={2.5}
          dot={false}
          activeDot={{ r: 4 }}
          isAnimationActive={false}
        />
        <ReferenceDot
          x={current.slide.length - 1}
          y={current.slide[current.slide.length - 1]}
          r={5}
          fill="var(--foreground)"
          stroke="var(--background)"
          strokeWidth={2}
          label={{
            value: formatSignedCents(
              current.slide[current.slide.length - 1],
              locale,
            ),
            position: 'right',
            offset: 8,
            className: HALO,
          }}
        />
      </LineChart>
    </ChartContainer>
  )
}

/** Stations at each price now, the cheapest picked out, the median dashed. */
export function SpreadChart({
  spread,
  price,
  label,
}: {
  spread: Spread
  /** The station being shown, marked among the others. */
  price?: number
  label: string
}) {
  const locale = getLocale()
  const ticks = priceTicks([0, ...spread.bins.map((bin) => bin.count)])
  const binOf = (cents: number) => Math.floor(cents / spread.step) * spread.step
  const fill = (bin: number) => {
    if (price != null && bin === binOf(price)) return 'var(--foreground)'
    return bin <= spread.cheap ? LEVEL_FILL.low : LEVEL_FILL.usual
  }
  return (
    <ChartContainer
      config={{}}
      role="figure"
      aria-label={label}
      className="aspect-auto h-60 w-full"
    >
      <BarChart
        accessibilityLayer
        data={spread.bins}
        margin={{ ...MARGIN, right: 8 }}
        barCategoryGap={1}
      >
        <CartesianGrid vertical={false} />
        <XAxis {...QUIET_AXIS} dataKey="price" tickMargin={8} minTickGap={24} />
        <YAxis
          {...QUIET_AXIS}
          width={Y_WIDTH}
          domain={[0, ticks[ticks.length - 1]]}
          ticks={ticks}
        />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
          content={({ active, payload }) => {
            const bin = payload[0]?.payload as
              Spread['bins'][number] | undefined
            if (!active || !bin) return null
            return (
              <Readout
                title={`${formatPrice(bin.price, locale)}–${formatCents(bin.price + spread.step - 0.1, locale)}`}
                rows={[{ label: '', value: stationsCount(bin.count) }]}
              />
            )
          }}
        />
        <Bar dataKey="count" maxBarSize={24} isAnimationActive={false}>
          {spread.bins.map((bin) => (
            <Cell key={bin.price} fill={fill(bin.price)} />
          ))}
        </Bar>
        <ReferenceLine
          x={binOf(spread.median)}
          stroke="var(--muted-foreground)"
          strokeDasharray="6 4"
          strokeWidth={1.5}
        />
      </BarChart>
    </ChartContainer>
  )
}
