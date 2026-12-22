import { RangeToggle } from './RangeToggle'
import { Card } from '#/components/Card'
import { ChecksChart } from '#/components/charts/ChecksChart'
import { TrendChart } from '#/components/charts/TrendChart'
import { useHistorySearch } from '#/hooks/use-history-search'
import { formatDate, formatDay } from '#/lib/format'
import { cents, price } from '#/lib/i18n'
import { medianGap } from '#/lib/pricing'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { PricePoint } from '#/lib/history'
import type { DayStats } from '#/lib/price-analysis'
import type { DayPrices, Jump } from '#/lib/price-patterns'

const HEIGHT = 'h-52 sm:h-64 lg:h-72'

/** From the first day shown to the last, in a sentence. */
function moveText(days: ReadonlyArray<DayPrices>, jumps: ReadonlyArray<Jump>) {
  const known = days.filter((d) => d.average != null)
  const [first, last] = [known[0], known[known.length - 1]]
  const change = medianGap(last.average!, first.average!)
  const since = {
    date: formatDate(first.at, getLocale()),
    amount: cents(change),
  }
  const moved =
    change === 0
      ? m.trend_flat(since)
      : change > 0
        ? m.trend_up(since)
        : m.trend_down(since)
  if (!jumps.length) return moved
  const biggest = jumps.reduce((a, b) => (b.rise > a.rise ? b : a))
  return `${moved} ${m.trend_jump({
    amount: cents(biggest.rise),
    date: formatDate(biggest.at, getLocale()),
  })}`
}

/** How the price moved over the days picked, and how far. */
export function TrendCard({
  days,
  stats,
  points,
  jumps,
  reference,
}: {
  days: ReadonlyArray<DayPrices>
  /** Null when nothing was recorded on those days. */
  stats: DayStats | null
  points: ReadonlyArray<PricePoint>
  jumps: ReadonlyArray<Jump>
  reference?: string
}) {
  const week = useHistorySearch().range === '1w'
  if (!stats)
    return (
      <Card
        title={m.trend_title()}
        answer={m.history_place_empty()}
        aside={<RangeToggle />}
      />
    )
  const shown = jumps.filter((j) => j.at > days[0].at)
  const benchmark = stats.comparison ? reference : undefined
  return (
    <Card
      title={m.trend_title()}
      answer={moveText(days, shown)}
      aside={<RangeToggle />}
    >
      {week ? (
        <ChecksChart
          points={points}
          days={days}
          reference={benchmark}
          label={m.trend_title()}
          className={HEIGHT}
        />
      ) : (
        <TrendChart
          days={days}
          jumps={shown}
          reference={benchmark}
          label={m.trend_title()}
          className={HEIGHT}
        />
      )}
      <dl className="grid grid-cols-3 gap-2 border-t pt-4 text-[13px] leading-tight">
        <Figure label={m.history_lowest()} value={stats.low.price}>
          {formatDay(stats.low.at, getLocale())}
        </Figure>
        <Figure label={m.history_col_average()} value={stats.mean} />
        <Figure label={m.history_highest()} value={stats.high.price}>
          {formatDay(stats.high.at, getLocale())}
        </Figure>
      </dl>
    </Card>
  )
}

function Figure({
  label,
  value,
  children,
}: {
  label: string
  value: number
  children?: React.ReactNode
}) {
  return (
    <div className="grid content-start gap-0.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-xl leading-tight font-bold tracking-tight">
        {price(value)}
      </dd>
      {children && <dd className="text-muted-foreground">{children}</dd>}
    </div>
  )
}
