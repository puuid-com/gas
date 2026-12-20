import {
  IconChartBar,
  IconChartHistogram,
  IconChartLine,
  IconDownload,
  IconTable,
} from '@tabler/icons-react'
import { ComparisonStats, PeriodStats } from './statistics'
import {
  DistributionChart,
  GapChart,
  HourChart,
  MovesChart,
  RangeChart,
  SlideChart,
  WeekChart,
} from '#/components/history/lazy-charts'
import {
  ChartSlot,
  Delta,
  Key,
  Keys,
  Numbers,
  Section,
} from '#/components/history/parts'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table'
import { Button } from '#/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '#/components/ui/dropdown-menu'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '#/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import {
  useHistorySearch,
  useSetHistorySearch,
} from '#/hooks/use-history-search'
import {
  formatDay,
  formatDayTime,
  formatHour,
  formatSignedCents,
  formatWeekday,
} from '#/lib/format'
import { RANGES, RANGE_DAYS } from '#/lib/history'
import {
  analyzeDays,
  checksCsv,
  dailyCsv,
  dailyGap,
} from '#/lib/price-analysis'
import { formatCount, cents, price, tankDollars } from '#/lib/i18n'
import {
  BLOCK_HOURS,
  HOUR_DAYS,
  hourlyPrices,
  priceMoves,
  weekPattern,
  weeklyPrices,
} from '#/lib/price-patterns'
import { medianGap } from '#/lib/pricing'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { PlaceHistory, PricePoint, Range } from '#/lib/history'
import type { DayStats } from '#/lib/price-analysis'
import type {
  DayPrices,
  Jump,
  Levels,
  PatternCell,
  dailySwing,
} from '#/lib/price-patterns'

function rangeLabel(range: Range) {
  switch (range) {
    case '1w':
      return m.range_1w()
    case '1m':
      return m.range_1m()
    case '3m':
      return m.range_3m()
    case '1y':
      return m.range_1y()
  }
}

function RangeToggle() {
  const { range } = useHistorySearch()
  const setSearch = useSetHistorySearch()
  return (
    <ToggleGroup
      type="single"
      variant="outline"
      spacing={0}
      value={range}
      onValueChange={(value) => {
        if (value) void setSearch({ range: value as Range })
      }}
      aria-label={m.history_range()}
      className="w-full sm:w-fit"
    >
      {RANGES.map((r) => (
        <ToggleGroupItem
          key={r}
          value={r}
          className="h-9 flex-1 text-[13px] data-[state=on]:bg-foreground data-[state=on]:text-background sm:flex-none"
        >
          {rangeLabel(r)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

const PANEL =
  'grid min-w-0 gap-5 pt-4 md:grid-cols-[minmax(0,1fr)_15rem] md:gap-8'
const TAB = 'px-1 text-[13px] sm:px-3 sm:text-sm [&_svg]:max-sm:hidden'

/** All views use the same calendar days, including the latest partial day. */
export function TrendSection({
  history: { points, days },
  jumps,
  reference,
  place,
}: {
  history: PlaceHistory
  jumps: ReadonlyArray<Jump>
  reference?: string
  place: string
}) {
  const locale = getLocale()
  const { range, station } = useHistorySearch()
  const shown = days.slice(-RANGE_DAYS[range])
  const stats = analyzeDays(shown)
  if (!stats)
    return (
      <Section
        title={m.history_trend()}
        caption={m.history_place_empty()}
        aside={<RangeToggle />}
      />
    )

  const comparison = stats.comparison
  const benchmark =
    reference && comparison
      ? m.history_region_median({ region: reference })
      : undefined
  const label = `${m.history_trend()}: ${place}`
  const from = shown[0].at
  const to = shown[shown.length - 1].at
  // Points are a suffix of the same checks that made the daily means.
  const detail = stats.checks <= points.length ? points : undefined
  return (
    <Section
      title={m.history_trend()}
      aside={<RangeToggle />}
      caption={
        <span className="flex flex-wrap gap-x-2 text-[13px] tabular-nums">
          <span>
            {formatDay(from, locale)} – {formatDay(to, locale)}
          </span>
          <span>
            {m.history_coverage({
              days: stats.count,
              checks: formatCount(stats.checks),
            })}
          </span>
        </span>
      }
    >
      <Tabs
        key={benchmark ?? ''}
        defaultValue="trend"
        className="min-w-0 gap-0"
      >
        <div className="flex items-center justify-between gap-2 border-b pb-1">
          <TabsList
            variant="line"
            aria-label={label}
            className="gap-1 p-0 max-sm:flex-1"
          >
            <TabsTrigger className={TAB} value="trend">
              <IconChartLine />
              {m.history_price()}
            </TabsTrigger>
            {benchmark && (
              <TabsTrigger className={TAB} value="gap">
                <IconChartBar />
                {m.history_gap()}
              </TabsTrigger>
            )}
            <TabsTrigger className={TAB} value="distribution">
              <IconChartHistogram />
              {m.history_distribution()}
            </TabsTrigger>
            <TabsTrigger className={TAB} value="data">
              <IconTable />
              {m.history_data()}
            </TabsTrigger>
          </TabsList>
          <ExportMenu days={shown} points={detail} checks={stats.checks} />
        </div>
        <TabsContent value="trend">
          <PriceTrend
            days={shown}
            points={points}
            jumps={jumps}
            benchmark={benchmark}
            label={label}
            stats={stats}
          />
        </TabsContent>
        {reference && comparison && (
          <TabsContent value="gap">
            <div className={PANEL}>
              <div className="min-w-0">
                <Keys>
                  <span>{m.history_gap_title({ region: reference })}</span>
                  <span className="ml-auto">¢/L</span>
                </Keys>
                <ChartSlot size="trend">
                  <GapChart
                    days={shown}
                    label={m.history_gap_title({ region: reference })}
                  />
                </ChartSlot>
                <p className="text-muted-foreground">
                  {m.history_gap_method()}
                </p>
              </div>
              <ComparisonStats comparison={comparison} place={reference} />
            </div>
          </TabsContent>
        )}
        <TabsContent value="distribution">
          <div className={PANEL}>
            <div className="min-w-0">
              <Keys>
                <Key mark="bg-muted-foreground">{m.history_histogram()}</Key>
                <Key mark="bg-chart-line">
                  {m.history_latest_day({
                    price: price(shown[shown.length - 1].average),
                  })}
                </Key>
                <span className="ml-auto">¢/L</span>
              </Keys>
              <ChartSlot size="trend">
                <DistributionChart days={shown} label={m.history_histogram()} />
              </ChartSlot>
              <p className="text-muted-foreground">{m.history_method()}</p>
            </div>
            <PeriodStats stats={stats} />
          </div>
        </TabsContent>
        <TabsContent value="data" className="flex min-w-0 flex-col gap-3 pt-4">
          <p className="text-muted-foreground">{m.history_method()}</p>
          {station && detail && (
            <Numbers>
              <MoveTable points={detail} count={stats.checks} />
            </Numbers>
          )}
          <div className="border [&_[data-slot=table-container]]:max-h-96">
            <DayTable days={shown} benchmark={benchmark} />
          </div>
        </TabsContent>
      </Tabs>
    </Section>
  )
}

function PriceTrend({
  days,
  points,
  jumps,
  benchmark,
  label,
  stats,
}: {
  days: Array<DayPrices>
  points: ReadonlyArray<PricePoint>
  jumps: ReadonlyArray<Jump>
  benchmark?: string
  label: string
  stats: DayStats
}) {
  const week = useHistorySearch().range === '1w'
  const { comparison } = stats
  return (
    <>
      <div className={PANEL}>
        <div className="min-w-0">
          <Keys>
            <span className="flex items-center gap-1.5">
              <span aria-hidden className="h-0.5 w-4 bg-chart-line" />
              {week ? m.history_each_check() : m.history_daily_mean()}
            </span>
            {!week && <Key mark="bg-chart-line/20">{m.history_low_high()}</Key>}
            {benchmark && (
              <span className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="w-4 border-t-[1.5px] border-dashed border-muted-foreground"
                />
                {benchmark}
              </span>
            )}
            <span className="ml-auto">¢/L</span>
          </Keys>
          <ChartSlot size="trend">
            {week ? (
              <WeekChart
                points={points}
                days={days}
                reference={benchmark}
                label={label}
              />
            ) : (
              <RangeChart
                days={days}
                jumps={jumps}
                reference={benchmark}
                label={label}
              />
            )}
          </ChartSlot>
          {comparison && benchmark && (
            <p className="mt-2 text-[13px] text-muted-foreground">
              {m.history_cheaper_days({
                benchmark,
                below: comparison.below,
                total: comparison.paired,
              })}
            </p>
          )}
        </div>
        <PeriodStats stats={stats} />
      </div>
      {days.some((d) => d.raised != null) && <MarketMoves days={days} />}
    </>
  )
}

function ExportMenu({
  days,
  points,
  checks,
}: {
  days: ReadonlyArray<DayPrices>
  points?: ReadonlyArray<PricePoint>
  checks: number
}) {
  const { fuel, station, city, region } = useHistorySearch()
  const download = (grain: 'daily' | 'checks', csv: string) => {
    const url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    )
    const link = document.createElement('a')
    const from = new Date(days[0].at * 1000).toISOString().slice(0, 10)
    const to = new Date(days[days.length - 1].at * 1000)
      .toISOString()
      .slice(0, 10)
    link.href = url
    link.download = `gas-${station ?? city ?? region ?? 'quebec'}-${fuel}-${grain}-${from}-${to}.csv`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={m.history_csv()}
          title={m.history_csv()}
          className="shrink-0 px-2 text-muted-foreground"
        >
          <IconDownload />
          <span className="hidden sm:inline">{m.history_csv()}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto">
        <DropdownMenuItem onSelect={() => download('daily', dailyCsv(days))}>
          {m.history_csv_days()}
        </DropdownMenuItem>
        {points ? (
          <DropdownMenuItem
            onSelect={() => download('checks', checksCsv(points, checks))}
          >
            {m.history_csv_checks()}
          </DropdownMenuItem>
        ) : (
          <DropdownMenuItem disabled>
            {m.history_csv_shorter()}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function MarketMoves({ days }: { days: Array<DayPrices> }) {
  const weekly = days.length > 120
  return (
    <div className="mt-4 flex flex-col gap-2 border-t pt-4">
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-xs text-muted-foreground">
        <h3 className="text-sm font-medium text-foreground">
          {weekly ? m.history_moves_week() : m.history_moves()}
        </h3>
        <Key mark="bg-tier-4">{m.history_raised()}</Key>
        <Key mark="bg-tier-0">{m.history_cut()}</Key>
      </div>
      <ChartSlot size="moves">
        <MovesChart
          days={weekly ? weeklyPrices(days) : days}
          weekly={weekly}
          label={m.history_moves()}
        />
      </ChartSlot>
    </div>
  )
}

/** Every price a station posted, latest first, with its move. */
function MoveTable({
  points,
  count,
}: {
  points: ReadonlyArray<PricePoint>
  count: number
}) {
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
        {priceMoves(points.slice(-count))
          .reverse()
          .map((move) => (
            <TableRow key={move.at}>
              <TableCell>{formatDayTime(move.at, getLocale())}</TableCell>
              <TableCell className="text-right tabular-nums">
                {price(move.price)}
              </TableCell>
              <TableCell className="text-right">
                {move.cents == null ? '—' : <Delta cents={move.cents} />}
              </TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  )
}

function DayTable({
  days,
  benchmark,
}: {
  days: ReadonlyArray<DayPrices>
  benchmark?: string
}) {
  const counted = days.some((d) => d.raised != null)
  return (
    <Table>
      <TableHeader className="sticky top-0 z-10 bg-background">
        <TableRow>
          <TableHead className="sticky left-0 bg-background">
            {m.history_col_date()}
          </TableHead>
          <TableHead className="text-right">
            {m.history_col_average()} · ¢/L
          </TableHead>
          <TableHead className="text-right">{m.history_col_change()}</TableHead>
          <TableHead className="text-right">{m.history_lowest()}</TableHead>
          <TableHead className="text-right">{m.history_highest()}</TableHead>
          {benchmark && (
            <>
              <TableHead className="text-right">{benchmark}</TableHead>
              <TableHead className="text-right">{m.history_gap()}</TableHead>
            </>
          )}
          <TableHead className="text-right">{m.history_checks()}</TableHead>
          {counted && (
            <>
              <TableHead className="text-right">{m.history_raised()}</TableHead>
              <TableHead className="text-right">{m.history_cut()}</TableHead>
            </>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {days
          .map((d, i) => {
            const before = i ? days[i - 1].average : null
            const gap = dailyGap(d)
            return (
              <TableRow key={d.at} className="tabular-nums">
                <TableCell className="sticky left-0 bg-background">
                  {formatDay(d.at, getLocale())}
                </TableCell>
                <TableCell className="text-right font-medium">
                  {price(d.average)}
                </TableCell>
                <TableCell className="text-right">
                  {before == null || d.average == null ? (
                    '—'
                  ) : (
                    <Delta cents={medianGap(d.average, before)} />
                  )}
                </TableCell>
                <TableCell className="text-right">{price(d.low)}</TableCell>
                <TableCell className="text-right">{price(d.high)}</TableCell>
                {benchmark && (
                  <>
                    <TableCell className="text-right">
                      {price(d.reference)}
                    </TableCell>
                    <TableCell className="text-right">
                      {gap == null ? '—' : <Delta cents={gap} />}
                    </TableCell>
                  </>
                )}
                <TableCell className="text-right">{d.checks}</TableCell>
                {counted && (
                  <>
                    <TableCell className="text-right tabular-nums">
                      {d.raised == null ? '—' : formatCount(d.raised)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {d.cut == null ? '—' : formatCount(d.cut)}
                    </TableCell>
                  </>
                )}
              </TableRow>
            )
          })
          .reverse()}
      </TableBody>
    </Table>
  )
}

/** Today against the hours it usually rises and falls. */
export function HourSection({
  points,
  swing,
  levels,
  place,
}: {
  points: ReadonlyArray<PricePoint>
  swing: ReturnType<typeof dailySwing>
  levels: Levels
  place: string
}) {
  const locale = getLocale()
  return (
    <Section
      title={m.history_hours()}
      caption={
        swing?.reliable
          ? `${m.history_hours_swing({
              cheap: formatHour(swing.cheap, locale),
              dear: formatHour(swing.dear, locale),
              amount: cents(swing.cents),
              lower: swing.lower,
              total: swing.total,
            })} ${tankDollars(swing.cents)}.`
          : swing
            ? m.history_hours_flat()
            : m.history_hours_short()
      }
    >
      <Keys>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-0.5 w-4 bg-foreground" />
          {m.history_today()}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-px w-4 bg-muted-foreground" />
          {m.history_yesterday()}
        </span>
        <Key mark="bg-muted-foreground/25">
          {m.history_hours_usual({ days: HOUR_DAYS })}
        </Key>
      </Keys>
      <ChartSlot size="comparison">
        <HourChart
          hours={hourlyPrices(points)}
          levels={levels}
          label={`${m.history_hours()}: ${place}`}
        />
      </ChartSlot>
    </Section>
  )
}

/** A moment this far below its week's average, this often, is worth the wait. */
const WORTH_CENTS = 1
const RELIABLE = 0.75

/** How each part of the week usually compares, and the one to wait for. */
export function WeekSection({ points }: { points: ReadonlyArray<PricePoint> }) {
  const locale = getLocale()
  const pattern = weekPattern(points)
  if (!pattern)
    return <Section title={m.history_week()} caption={m.history_week_short()} />
  const best = pattern.reduce((a, b) => (b.average < a.average ? b : a))
  const worst = pattern.reduce((a, b) => (b.average > a.average ? b : a))
  const reliable =
    best.average <= -WORTH_CENTS && best.below >= best.weeks * RELIABLE
  const moment = (cell: PatternCell) =>
    m.history_week_moment({
      day: formatWeekday(cell.weekday, locale),
      time: blockLabel(cell.hour),
      amount: formatSignedCents(cell.average, locale),
    })
  return (
    <Section
      title={m.history_week()}
      caption={
        reliable ? (
          <>
            {m.history_week_best({ moment: moment(best) })}
            <br />
            {m.history_week_worst({ moment: moment(worst) })}
          </>
        ) : (
          m.history_week_flat()
        )
      }
    >
      <WeekGrid pattern={pattern} />
      <p className="text-xs text-muted-foreground">
        {m.history_week_caption({
          weeks: Math.max(...pattern.map((c) => c.weeks)),
        })}
      </p>
    </Section>
  )
}

const blockLabel = (hour: number) =>
  `${formatHour(hour, getLocale())} – ${formatHour(hour + BLOCK_HOURS, getLocale())}`

function WeekGrid({ pattern }: { pattern: ReadonlyArray<PatternCell> }) {
  const locale = getLocale()
  // Below a cent either way the colour stays faint, however flat the week.
  const extent = Math.max(3, ...pattern.map((c) => Math.abs(c.average)))
  const blocks = [...new Set(pattern.map((c) => c.hour))]
  return (
    <table className="w-full table-fixed border-separate border-spacing-0.5 text-center text-xs tabular-nums">
      <thead>
        <tr>
          <td className="w-16 sm:w-28" />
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
        {blocks.map((hour) => (
          <tr key={hour}>
            <th
              scope="row"
              className="text-left leading-tight font-medium text-muted-foreground"
            >
              {blockLabel(hour)}
            </th>
            {pattern
              .filter((c) => c.hour === hour)
              .map((c) => (
                <td
                  key={c.weekday}
                  className="h-11 font-medium"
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

/** Where the slide since the last jump stands beside the ones before. */
export function SlideSection({ jumps }: { jumps: ReadonlyArray<Jump> }) {
  const current = jumps[jumps.length - 1]
  const before = jumps[jumps.length - 2]
  const since = {
    amount: cents(current.slide[current.slide.length - 1]),
    days: current.slide.length - 1,
    rise: cents(current.rise),
    date: formatDay(current.at, getLocale()),
  }
  return (
    <Section
      title={m.history_slide()}
      caption={
        <>
          {current.slide[current.slide.length - 1] < -0.05
            ? m.history_slide_down(since)
            : m.history_slide_flat(since)}{' '}
          {m.history_slide_past({
            amount: cents(Math.min(...before.slide)),
            days: before.slide.length - 1,
          })}
        </>
      }
    >
      <Keys>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-0.5 w-4 bg-foreground" />
          {m.history_slide_now()}
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-px w-4 bg-muted-foreground" />
          {m.history_slide_before()}
        </span>
      </Keys>
      <ChartSlot size="comparison">
        <SlideChart jumps={jumps} label={m.history_slide()} />
      </ChartSlot>
    </Section>
  )
}
