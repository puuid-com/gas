import { useId, useState } from 'react'
import { Switch } from '#/components/ui/switch'
import {
  Area,
  ComposedChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from '#/components/ui/chart'
import { formatDay, formatDayTime, formatPrice } from '#/lib/format'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { ChartConfig } from '#/components/ui/chart'

export interface SeriesSpec {
  key: string
  label: string
  /** The subject draws solid in the accent; comparisons are dashed and grey. */
  role: 'subject' | 'reference'
  /** Steps between changes instead of joining them with a slope. */
  step?: boolean
}

type PricePoint = { at: number } & Record<string, number | null>
interface PricePlotProps {
  data: Array<PricePoint>
  series: Array<SeriesSpec>
  subject: SeriesSpec
  latest: { at: number; price: number }
  showRange: boolean
}
/**
 * Prices over time on one ¢/L scale: the subject (a region's median, a
 * station's price) against a reference median.
 */
export function PriceChart({
  data,
  series,
}: {
  data: Array<PricePoint>
  series: Array<SeriesSpec>
}) {
  const [showRange, setShowRange] = useState(false)
  const rangeId = useId()
  const hasRange = data[0]?.min != null && data[0]?.max != null
  const locale = getLocale()
  const subject = series.find((s) => s.role === 'subject')!

  const observations = data.flatMap((p) => {
    const price = p[subject.key]
    return price == null ? [] : [{ at: p.at, price }]
  })
  if (!observations.length)
    return (
      <p className="text-sm text-muted-foreground">
        {m.history_no_observations()}
      </p>
    )
  const low = observations.reduce((a, b) => (a.price <= b.price ? a : b))
  const high = observations.reduce((a, b) => (a.price >= b.price ? a : b))
  const latest = observations[observations.length - 1]

  return (
    <div className="min-w-0 overflow-hidden rounded-lg border bg-background">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 pt-4 text-xs">
        {series.map((s) => (
          <div key={s.key} className="flex items-center gap-2">
            <span
              aria-hidden
              className={
                s.role === 'subject'
                  ? 'w-5 border-t-[3px] border-chart-line'
                  : 'w-5 border-t-2 border-dashed border-muted-foreground'
              }
            />
            {s.label}
          </div>
        ))}
        {hasRange && (
          <div className="flex items-center gap-2">
            <Switch
              className="data-[state=checked]:bg-primary data-[state=unchecked]:bg-input [&[data-state=checked]>span]:translate-x-[calc(100%-2px)]"
              id={rangeId}
              size="sm"
              checked={showRange}
              onCheckedChange={setShowRange}
            />
            <label htmlFor={rangeId}>{m.history_station_range()}</label>
          </div>
        )}
        <span className="ml-auto text-muted-foreground">¢/L</span>
      </div>
      <PricePlot
        data={data}
        series={series}
        latest={latest}
        subject={subject}
        showRange={hasRange && showRange}
      />
      <dl className="grid grid-cols-3 divide-x border-t bg-muted/30">
        {(
          [
            [m.history_latest(), latest],
            [hasRange ? m.history_low_median() : m.history_lowest(), low],
            [hasRange ? m.history_high_median() : m.history_highest(), high],
          ] as const
        ).map(([label, point]) => (
          <div key={label} className="min-w-0 px-3 py-3 sm:px-5">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 font-semibold tracking-tight tabular-nums sm:text-xl">
              {formatPrice(point.price, locale)}
            </dd>
            <dd className="text-xs text-muted-foreground">
              {formatDay(point.at, locale)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function PricePlot({
  data,
  series,
  subject,
  latest,
  showRange,
}: PricePlotProps) {
  const locale = getLocale()
  const config = Object.fromEntries(
    series.map((s) => [
      s.key,
      {
        label: s.label,
        color:
          s.role === 'subject'
            ? 'var(--chart-line)'
            : 'var(--muted-foreground)',
      },
    ]),
  ) satisfies ChartConfig
  const reference = series.find((s) => s.role === 'reference')
  const short = data[data.length - 1].at - data[0].at < 86400
  return (
    <ChartContainer config={config} className="aspect-auto h-56 w-full sm:h-72">
      <ComposedChart
        accessibilityLayer
        data={data.map((p) => ({
          ...p,
          spread: [p.min, p.max],
        }))}
        margin={{ top: 18, right: 20, bottom: 2, left: 4 }}
      >
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey="at"
          type="number"
          scale="linear"
          domain={
            data.length === 1
              ? [data[0].at - 3600, data[0].at + 3600]
              : ['dataMin', 'dataMax']
          }
          ticks={short ? data.map((p) => p.at) : undefined}
          tickFormatter={(at: number) =>
            short ? formatDayTime(at, locale) : formatDay(at, locale)
          }
          tickLine={false}
          axisLine={false}
          tickMargin={8}
          minTickGap={40}
        />
        <YAxis
          domain={[
            (min: number) => Math.floor(min - 1),
            (max: number) => Math.ceil(max + 1),
          ]}
          allowDecimals={false}
          tickFormatter={(v: number) => String(Math.round(v))}
          tickLine={false}
          axisLine={false}
          width={36}
        />
        <ChartTooltip
          content={<ChartTooltipContent {...priceTooltip(series, locale)} />}
        />
        <Area
          dataKey={showRange ? 'spread' : subject.key}
          type={subject.step ? 'stepAfter' : 'linear'}
          baseValue="dataMin"
          stroke="none"
          fill="var(--chart-line)"
          fillOpacity={showRange ? 0.15 : 0.09}
          tooltipType={showRange ? undefined : 'none'}
          activeDot={false}
          isAnimationActive={false}
        />
        {reference && (
          <Line
            dataKey={reference.key}
            type="linear"
            stroke="var(--muted-foreground)"
            strokeWidth={1.5}
            strokeDasharray="5 4"
            dot={
              data.length === 1
                ? { r: 3, fill: 'var(--muted-foreground)' }
                : false
            }
            isAnimationActive={false}
          />
        )}
        <Line
          dataKey={subject.key}
          type={subject.step ? 'stepAfter' : 'linear'}
          stroke="var(--chart-line)"
          strokeWidth={2.5}
          dot={data.length < 30 ? { r: 2, fill: 'var(--chart-line)' } : false}
          activeDot={{ r: 5 }}
          isAnimationActive={false}
        />
        <ReferenceDot
          x={latest.at}
          y={latest.price}
          r={4}
          fill="var(--chart-line)"
          stroke="var(--background)"
          strokeWidth={2}
        />
      </ComposedChart>
    </ChartContainer>
  )
}

function priceTooltip(
  series: Array<SeriesSpec>,
  locale: string,
): React.ComponentProps<typeof ChartTooltipContent> {
  return {
    labelFormatter: (_, payload) => {
      const at = (payload[0]?.payload as { at?: number } | undefined)?.at
      return at == null ? null : formatDayTime(at, locale)
    },
    formatter: (value, name) => (
      <div className="flex flex-1 items-center justify-between gap-4">
        <span className="text-muted-foreground">
          {name === 'spread'
            ? m.history_station_range()
            : (series.find((x) => x.key === name)?.label ?? name)}
        </span>
        <span className="font-medium text-foreground tabular-nums">
          {Array.isArray(value)
            ? value.map((v) => formatPrice(Number(v), locale)).join('–')
            : formatPrice(Number(value), locale)}{' '}
          ¢/L
        </span>
      </div>
    ),
  }
}

/**
 * Each region's median now, cheapest first, as horizontal bars. The selected
 * region is drawn in the accent; a click selects (or clears) a region.
 */
export function RegionChart({
  regions,
  selected,
  label,
  onSelect,
}: {
  regions: Array<{ region: string; median: number }>
  selected?: string
  label: string
  onSelect: (region: string) => void
}) {
  const locale = getLocale()
  const data = [...regions].sort((a, b) => a.median - b.median)
  const config = {
    median: { label, color: 'var(--chart-line)' },
  } satisfies ChartConfig
  const values = data.map((d) => d.median)
  const low = Math.floor(Math.min(...values) - 2)
  const high = Math.ceil(Math.max(...values) + 1)

  return (
    <ChartContainer
      config={config}
      className="aspect-auto w-full"
      style={{ height: data.length * 28 + 32 }}
    >
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 0, right: 48, bottom: 0, left: 0 }}
        barCategoryGap={4}
      >
        <CartesianGrid horizontal={false} />
        <XAxis
          type="number"
          domain={[low, high]}
          allowDataOverflow
          tickFormatter={(v: number) => String(Math.round(v))}
          tickLine={false}
          axisLine={false}
          tickMargin={8}
        />
        <YAxis
          type="category"
          dataKey="region"
          width={140}
          interval={0}
          tickFormatter={(r: string) =>
            r.length > 20 ? `${r.slice(0, 19)}…` : r
          }
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12 }}
        />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
          content={
            <ChartTooltipContent
              hideIndicator
              formatter={(value) => (
                <span className="font-medium text-foreground tabular-nums">
                  {Array.isArray(value)
                    ? value.map((v) => formatPrice(Number(v), locale)).join('–')
                    : formatPrice(Number(value), locale)}{' '}
                  ¢/L
                </span>
              )}
            />
          }
        />
        <Bar
          dataKey="median"
          radius={0}
          isAnimationActive={false}
          className="cursor-pointer"
          onClick={(entry) => {
            const region = (entry as { payload?: { region?: string } }).payload
              ?.region
            if (region) onSelect(region)
          }}
          label={{
            position: 'right',
            className: 'fill-muted-foreground text-xs tabular-nums',
            formatter: (v: unknown) => formatPrice(Number(v), locale),
          }}
        >
          {data.map((d) => (
            <Cell
              key={d.region}
              fill={
                !selected || d.region === selected
                  ? 'var(--color-median)'
                  : 'var(--muted-foreground)'
              }
              fillOpacity={!selected || d.region === selected ? 1 : 0.35}
            />
          ))}
        </Bar>
      </BarChart>
    </ChartContainer>
  )
}

/**
 * How many stations post each price right now, in 1 ¢ bins, with the median
 * marked.
 */
export function DistributionChart({
  prices,
  label,
}: {
  /** Current prices in ¢/L, sorted ascending. */
  prices: ReadonlyArray<number>
  label: string
}) {
  const locale = getLocale()
  const low = Math.floor(prices[0])
  const high = Math.floor(prices[prices.length - 1])
  const bins = Array.from({ length: high - low + 1 }, (_, i) => ({
    price: low + i,
    count: 0,
  }))
  for (const p of prices) bins[Math.floor(p) - low].count++
  const mid = prices.length >> 1
  const median =
    prices.length % 2 ? prices[mid] : (prices[mid - 1] + prices[mid]) / 2
  const config = {
    count: { label, color: 'var(--chart-line)' },
  } satisfies ChartConfig

  return (
    <ChartContainer config={config} className="aspect-auto h-48 w-full sm:h-56">
      <BarChart
        data={bins}
        margin={{ top: 20, right: 8, bottom: 0, left: 0 }}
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
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          width={36}
        />
        <ChartTooltip
          cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
          content={
            <ChartTooltipContent
              hideIndicator
              labelFormatter={(_, payload) => {
                const price = (
                  payload[0]?.payload as { price?: number } | undefined
                )?.price
                return price == null
                  ? null
                  : `${formatPrice(price, locale)}–${formatPrice(price + 0.9, locale)} ¢/L`
              }}
              formatter={(value) => (
                <span className="font-medium text-foreground tabular-nums">
                  {value} {label}
                </span>
              )}
            />
          }
        />
        <Bar
          dataKey="count"
          fill="var(--color-count)"
          radius={0}
          isAnimationActive={false}
        />
        <ReferenceLine
          x={Math.floor(median)}
          stroke="var(--foreground)"
          strokeDasharray="4 4"
          label={{
            value: formatPrice(median, locale),
            position: 'top',
            className: 'fill-foreground text-xs font-medium tabular-nums',
          }}
        />
      </BarChart>
    </ChartContainer>
  )
}
