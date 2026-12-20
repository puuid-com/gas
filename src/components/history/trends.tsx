import {
  HourChart,
  MovesChart,
  RangeChart,
  SlideChart,
  WeekChart,
} from '#/components/history/lazy-charts'
import {
  Delta,
  Key,
  Keys,
  LevelKeys,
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
import { DAY, RANGES, RANGE_DAYS } from '#/lib/history'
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
    >
      {RANGES.map((r) => (
        <ToggleGroupItem
          key={r}
          value={r}
          className="h-9 px-3 text-[13px] data-[state=on]:bg-foreground data-[state=on]:text-background"
        >
          {rangeLabel(r)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/** How the place compares with its reference over these days, in a sentence. */
function gapText(days: ReadonlyArray<DayPrices>, place: string) {
  const gaps = days.flatMap((d) =>
    d.average == null || d.reference == null ? [] : [d.average - d.reference],
  )
  if (!gaps.length) return null
  const gap = gaps.reduce((sum, g) => sum + g, 0) / gaps.length
  if (Math.abs(gap) < 0.05) return m.history_gap_same({ place })
  return gap < 0
    ? m.history_gap_below({ amount: cents(gap), place })
    : m.history_gap_above({ amount: cents(gap), place })
}

const WEEKLY_DAYS = 120

/** The price over the chosen period, and who moved it. */
export function TrendSection({
  history: { points, days },
  levels,
  jumps,
  reference,
  place,
  moves,
}: {
  history: PlaceHistory
  levels: Levels
  jumps: ReadonlyArray<Jump>
  /** The place whose median it's compared with, if any. */
  reference?: string
  place: string
  /** List each price change rather than each day, for a single station. */
  moves: boolean
}) {
  const locale = getLocale()
  const { range } = useHistorySearch()
  const shown = days.slice(-RANGE_DAYS[range])
  const sold = shown.flatMap((d) =>
    d.low == null || d.high == null
      ? []
      : [{ at: d.at, low: d.low, high: d.high }],
  )
  if (!sold.length)
    return (
      <Section
        title={m.history_trend()}
        caption={m.history_place_empty()}
        aside={<RangeToggle />}
      />
    )
  const low = sold.reduce((a, b) => (b.low <= a.low ? b : a))
  const high = sold.reduce((a, b) => (b.high >= a.high ? b : a))
  // Two pixels per day is too thin to read: a long history is drawn by week.
  const weekly = shown.length > WEEKLY_DAYS
  const rows = weekly ? weeklyPrices(shown) : shown
  const label = `${m.history_trend()}: ${place}`
  const counted = shown.some((d) => d.raised != null)
  const referenceLabel =
    reference && m.history_region_median({ region: reference })

  return (
    <Section
      title={m.history_trend()}
      caption={
        <>
          {m.history_extremes({
            low: price(low.low),
            lowDate: formatDay(low.at, locale),
            high: price(high.high),
            highDate: formatDay(high.at, locale),
          })}{' '}
          {reference && gapText(shown, reference)}
        </>
      }
      aside={<RangeToggle />}
    >
      <Keys>
        <LevelKeys levels={levels} />
        {referenceLabel && (
          <span className="flex items-center gap-1.5">
            <span
              aria-hidden
              className="w-4 border-t-[1.5px] border-dashed border-muted-foreground"
            />
            {referenceLabel}
          </span>
        )}
        <span className="ml-auto">¢/L</span>
      </Keys>
      <div className="flex flex-col gap-3">
        {range === '1w' ? (
          <WeekChart
            points={points}
            days={rows}
            levels={levels}
            reference={referenceLabel}
            label={label}
          />
        ) : (
          <RangeChart
            days={rows}
            weekly={weekly}
            now={points[points.length - 1].price}
            levels={levels}
            jumps={weekly ? [] : jumps}
            reference={referenceLabel}
            label={label}
          />
        )}
        {counted && (
          <div className="flex flex-col gap-2 border-t pt-4">
            <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-xs text-muted-foreground">
              <h3 className="text-sm font-medium text-foreground">
                {weekly ? m.history_moves_week() : m.history_moves()}
              </h3>
              <Key mark="bg-tier-4">{m.history_raised()}</Key>
              <Key mark="bg-tier-0">{m.history_cut()}</Key>
            </div>
            <MovesChart days={rows} weekly={weekly} label={m.history_moves()} />
          </div>
        )}
      </div>
      <Numbers>
        {moves && RANGE_DAYS[range] <= 30 ? (
          <MoveTable
            points={points.filter((p) => p.at >= shown[0].at - DAY / 2)}
          />
        ) : (
          <DayTable days={shown} />
        )}
      </Numbers>
    </Section>
  )
}

/** Every price a station posted, latest first, with its move. */
function MoveTable({ points }: { points: ReadonlyArray<PricePoint> }) {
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
        {priceMoves(points)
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

function DayTable({ days }: { days: ReadonlyArray<DayPrices> }) {
  const counted = days.some((d) => d.raised != null)
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{m.history_col_date()}</TableHead>
          <TableHead className="text-right">{m.history_lowest()}</TableHead>
          <TableHead className="text-right">{m.history_highest()}</TableHead>
          <TableHead className="text-right">
            {m.history_col_average()}
          </TableHead>
          <TableHead className="text-right">{m.history_col_change()}</TableHead>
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
            return (
              <TableRow key={d.at}>
                <TableCell>{formatDay(d.at, getLocale())}</TableCell>
                {[d.low, d.high, d.average].map((value, column) => (
                  <TableCell
                    key={['low', 'high', 'average'][column]}
                    className="text-right tabular-nums"
                  >
                    {price(value)}
                  </TableCell>
                ))}
                <TableCell className="text-right">
                  {before == null || d.average == null ? (
                    '—'
                  ) : (
                    <Delta cents={medianGap(d.average, before)} />
                  )}
                </TableCell>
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
          : m.history_hours_flat()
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
      <HourChart
        hours={hourlyPrices(points)}
        levels={levels}
        label={`${m.history_hours()}: ${place}`}
      />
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
      <SlideChart jumps={jumps} label={m.history_slide()} />
    </Section>
  )
}
