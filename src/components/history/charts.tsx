import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts'
import { ChartContainer, ChartTooltip } from '#/components/ui/chart'
import {
  formatCents,
  formatDay,
  formatPrice,
  formatSignedCents,
} from '#/lib/format'
import { medianGap } from '#/lib/pricing'
import { priceTicks } from '#/lib/price-patterns'
import { stationsCount } from '#/lib/i18n'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { DayPrices, Spread } from '#/lib/price-patterns'

/** Both charts over time share their frame, so their dates line up. */
const PLOT = { margin: { top: 20, right: 20, bottom: 0, left: 0 } }
const Y_WIDTH = 36
const HALO =
  'fill-foreground font-semibold [paint-order:stroke] stroke-background [stroke-width:4px]'

function dateAxis(locale: string) {
  return {
    dataKey: 'at',
    type: 'number' as const,
    domain: ['dataMin', 'dataMax'] as const,
    tickFormatter: (at: number) => formatDay(at, locale),
    tickLine: false,
    axisLine: false,
    tickMargin: 8,
    minTickGap: 48,
  }
}

/** Every day when they fit, else evenly spaced days, the latest always shown. */
function dayTicks(days: ReadonlyArray<DayPrices>) {
  const step = Math.max(1, Math.ceil((days.length - 1) / 6))
  return days
    .filter((_, i) => (days.length - 1 - i) % step === 0)
    .map((d) => d.at)
}

function Readout({
  title,
  rows,
}: {
  title: string
  rows: Array<{ key: string; label: string; value: string; mark?: string }>
}) {
  return (
    <div className="grid min-w-40 gap-1.5 border bg-background p-3 text-xs shadow-sm">
      <p className="text-muted-foreground">{title}</p>
      {rows.map((row) => (
        <p key={row.key} className="flex items-center gap-2">
          {row.mark && <span aria-hidden className={`h-0.5 w-3 ${row.mark}`} />}
          <span className="text-muted-foreground">{row.label}</span>
          <strong className="ml-auto pl-3 font-semibold tabular-nums">
            {row.value}
          </strong>
        </p>
      ))}
    </div>
  )
}

/**
 * Two lines, one per time of day, because joining morning to evening to
 * morning draws a zigzag that hides the trend. The band between them is what
 * waiting until evening saves.
 */
export function TrendChart({
  days,
  label,
}: {
  days: ReadonlyArray<DayPrices>
  label: string
}) {
  const locale = getLocale()
  const readings = days.flatMap((d) =>
    [d.day, d.evening].flatMap((price) =>
      price == null ? [] : [{ at: d.at, price }],
    ),
  )
  const low = readings.reduce((a, b) => (b.price <= a.price ? b : a))
  const high = readings.reduce((a, b) => (b.price >= a.price ? b : a))
  // Room under the lowest price for its label.
  const room = (high.price - low.price) * 0.1
  const ticks = priceTicks([low.price - room, high.price])
  const dot = days.length < 4 ? { r: 3 } : false

  return (
    <ChartContainer
      config={{}}
      role="figure"
      aria-label={label}
      className="aspect-auto h-64 w-full sm:h-80"
    >
      <ComposedChart
        accessibilityLayer
        data={days.map((d) => ({
          ...d,
          between:
            d.day == null || d.evening == null ? null : [d.evening, d.day],
        }))}
        margin={PLOT.margin}
      >
        <CartesianGrid vertical={false} />
        <XAxis {...dateAxis(locale)} ticks={dayTicks(days)} />
        <YAxis
          width={Y_WIDTH}
          domain={[ticks[0], ticks[ticks.length - 1]]}
          ticks={ticks}
          tickLine={false}
          axisLine={false}
        />
        <ChartTooltip
          content={({ active, payload }) => {
            const d = payload[0]?.payload as DayPrices | undefined
            if (!active || !d) return null
            const price = (value: number | null) =>
              value == null ? '—' : formatPrice(value, locale)
            return (
              <Readout
                title={formatDay(d.at, locale)}
                rows={[
                  {
                    key: 'day',
                    label: m.history_reading_day(),
                    value: price(d.day),
                    mark: 'bg-foreground',
                  },
                  {
                    key: 'evening',
                    label: m.history_reading_evening(),
                    value: price(d.evening),
                    mark: 'bg-chart-line',
                  },
                  ...(d.day == null || d.evening == null
                    ? []
                    : [
                        {
                          key: 'gap',
                          label: m.history_col_difference(),
                          value: formatSignedCents(
                            medianGap(d.evening, d.day),
                            locale,
                          ),
                        },
                      ]),
                ]}
              />
            )
          }}
        />
        <Area
          dataKey="between"
          stroke="none"
          fill="var(--chart-line)"
          fillOpacity={0.1}
          activeDot={false}
          isAnimationActive={false}
        />
        <Line
          dataKey="day"
          stroke="var(--foreground)"
          strokeWidth={2}
          dot={dot}
          activeDot={{ r: 4 }}
          isAnimationActive={false}
        />
        <Line
          dataKey="evening"
          stroke="var(--chart-line)"
          strokeWidth={2}
          dot={dot}
          activeDot={{ r: 4 }}
          isAnimationActive={false}
        />
        {high.price > low.price &&
          [high, low].map((point) => (
            <ReferenceDot
              key={point.price}
              x={point.at}
              y={point.price}
              r={4}
              fill={
                days.some((d) => d.at === point.at && d.day === point.price)
                  ? 'var(--foreground)'
                  : 'var(--chart-line)'
              }
              stroke="var(--background)"
              strokeWidth={2}
              label={{
                value: formatPrice(point.price, locale),
                position: point === high ? 'top' : 'bottom',
                offset: 8,
                className: HALO,
              }}
            />
          ))}
      </ComposedChart>
    </ChartContainer>
  )
}

/** Each day's difference from the reference price: below zero is cheaper. */
export function GapChart({
  days,
  label,
}: {
  days: ReadonlyArray<DayPrices>
  label: string
}) {
  const locale = getLocale()
  const ticks = priceTicks([0, ...days.flatMap((d) => d.gap ?? [])])
  return (
    <ChartContainer
      config={{}}
      role="figure"
      aria-label={label}
      className="aspect-auto h-52 w-full"
    >
      <BarChart accessibilityLayer data={[...days]} margin={PLOT.margin}>
        <CartesianGrid vertical={false} />
        <XAxis
          {...dateAxis(locale)}
          type="category"
          domain={undefined}
          ticks={dayTicks(days)}
          interval={0}
        />
        <YAxis
          width={Y_WIDTH}
          domain={[ticks[0], ticks[ticks.length - 1]]}
          ticks={ticks}
          tickFormatter={(v: number) =>
            v > 0 ? `+${v}` : String(v).replace('-', '−')
          }
          tickLine={false}
          axisLine={false}
        />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
          content={({ active, payload }) => {
            const d = payload[0]?.payload as DayPrices | undefined
            if (!active || d?.gap == null) return null
            return (
              <Readout
                title={formatDay(d.at, locale)}
                rows={[
                  {
                    key: 'gap',
                    label: m.history_col_difference(),
                    value: formatSignedCents(d.gap, locale),
                  },
                ]}
              />
            )
          }}
        />
        <Bar dataKey="gap" maxBarSize={16} isAnimationActive={false}>
          {days.map((d) => (
            <Cell
              key={d.at}
              fill={
                (d.gap ?? 0) < 0
                  ? 'var(--color-price-saving)'
                  : 'var(--muted-foreground)'
              }
            />
          ))}
        </Bar>
        <ReferenceLine y={0} stroke="var(--foreground)" />
      </BarChart>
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
  const fill = (bin: number) => {
    if (price != null && bin === Math.floor(price)) return 'var(--chart-line)'
    return bin <= Math.floor(spread.cheap)
      ? 'var(--color-price-saving)'
      : 'var(--muted-foreground)'
  }
  return (
    <ChartContainer
      config={{}}
      role="figure"
      aria-label={label}
      className="aspect-auto h-52 w-full"
    >
      <BarChart
        accessibilityLayer
        data={spread.bins}
        margin={PLOT.margin}
        barCategoryGap={1}
      >
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="price"
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={24}
        />
        <YAxis
          width={Y_WIDTH}
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
        />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
          content={({ active, payload }) => {
            const bin = payload[0]?.payload as
              Spread['bins'][number] | undefined
            if (!active || !bin) return null
            return (
              <Readout
                title={`${formatPrice(bin.price, locale)}–${formatCents(bin.price + 0.9, locale)}`}
                rows={[
                  { key: 'n', label: '', value: stationsCount(bin.count) },
                ]}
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
          x={Math.floor(spread.median)}
          stroke="var(--foreground)"
          strokeDasharray="6 4"
          strokeWidth={1.5}
        />
      </BarChart>
    </ChartContainer>
  )
}
