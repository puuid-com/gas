import { useState } from 'react'
import { IconChevronDown, IconDownload } from '@tabler/icons-react'
import { Card } from '#/components/Card'
import { ColumnMove } from '#/components/PumpPrice'
import { Button } from '#/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table'
import { useHistorySearch } from '#/hooks/use-history-search'
import { formatDay, formatDayTime } from '#/lib/format'
import { daysCount, formatCount, price } from '#/lib/i18n'
import { checksCsv, dailyCsv, dailyGap } from '#/lib/price-analysis'
import { priceMoves } from '#/lib/price-patterns'
import { medianGap } from '#/lib/pricing'
import { cn } from '#/lib/utils'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { PricePoint } from '#/lib/history'
import type { DayStats } from '#/lib/price-analysis'
import type { DayPrices } from '#/lib/price-patterns'

type View = 'days' | 'checks'

/** The numbers behind every chart, to read or to take away. */
export function NumbersCard({
  days,
  stats,
  points,
  reference,
  ofStation,
}: {
  days: ReadonlyArray<DayPrices>
  stats: DayStats
  points: ReadonlyArray<PricePoint>
  reference?: string
  ofStation: boolean
}) {
  const [view, setView] = useState<View | null>(null)
  const download = useDownload(days)
  // Points are a suffix of the same checks that made the daily averages.
  const checks = stats.checks <= points.length ? stats.checks : null
  const views: Array<View> =
    ofStation && checks != null ? ['days', 'checks'] : ['days']
  return (
    <Card
      heading="h3"
      title={m.numbers_title()}
      answer={m.numbers_answer({
        checks: formatCount(stats.checks),
        days: daysCount(stats.count),
      })}
    >
      <div className="flex flex-wrap gap-2">
        {views.map((option) => (
          <Button
            key={option}
            variant="secondary"
            className="h-11"
            aria-expanded={view === option}
            onClick={() => setView(view === option ? null : option)}
          >
            {option === 'days' ? m.numbers_days() : m.numbers_checks()}
            <IconChevronDown
              data-icon="inline-end"
              className={cn(
                'transition-transform',
                view === option && 'rotate-180',
              )}
            />
          </Button>
        ))}
        <Button
          variant="ghost"
          className="h-11"
          onClick={() => download('daily', dailyCsv(days))}
        >
          <IconDownload data-icon="inline-start" />
          {m.numbers_csv_days()}
        </Button>
        {checks != null && (
          <Button
            variant="ghost"
            className="h-11"
            onClick={() => download('checks', checksCsv(points, checks))}
          >
            <IconDownload data-icon="inline-start" />
            {m.numbers_csv_checks()}
          </Button>
        )}
      </div>
      {view && (
        <div className="figures rounded-2xl border [&_[data-slot=table-container]]:max-h-96 [&_[data-slot=table-container]]:rounded-2xl">
          {view === 'days' ? (
            <DayTable days={days} reference={reference} />
          ) : (
            <MoveTable points={points.slice(-(checks ?? 0))} />
          )}
        </div>
      )}
    </Card>
  )
}

function useDownload(days: ReadonlyArray<DayPrices>) {
  const { fuel, station, city, region } = useHistorySearch()
  const date = (at: number) => new Date(at * 1000).toISOString().slice(0, 10)
  return (grain: 'daily' | 'checks', csv: string) => {
    const url = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = `gas-${station ?? city ?? region ?? 'quebec'}-${fuel}-${grain}-${date(days[0].at)}-${date(days[days.length - 1].at)}.csv`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }
}

const HEAD = 'sticky top-0 z-10 bg-card'
const FIRST = 'sticky left-0 bg-card'

function DayTable({
  days,
  reference,
}: {
  days: ReadonlyArray<DayPrices>
  reference?: string
}) {
  const counted = days.some((d) => d.raised != null)
  const count = (value: number | null) =>
    value == null ? '—' : formatCount(value)
  return (
    <Table>
      <TableHeader className={HEAD}>
        <TableRow className="*:text-right">
          <TableHead className={`${FIRST} text-left!`}>
            {m.history_col_date()}
          </TableHead>
          <TableHead>{m.history_col_average()}</TableHead>
          <TableHead>{m.history_col_change()}</TableHead>
          <TableHead>{m.history_lowest()}</TableHead>
          <TableHead>{m.history_highest()}</TableHead>
          {reference && (
            <>
              <TableHead>{reference}</TableHead>
              <TableHead>{m.compare_gap()}</TableHead>
            </>
          )}
          <TableHead>{m.history_checks()}</TableHead>
          {counted && (
            <>
              <TableHead>{m.history_raised()}</TableHead>
              <TableHead>{m.history_cut()}</TableHead>
            </>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {days
          .map((d, i) => {
            const before = i ? days[i - 1].average : null
            return (
              <TableRow
                key={d.at}
                className="*:text-right hover:bg-transparent"
              >
                <TableCell className={`${FIRST} text-left!`}>
                  {formatDay(d.at, getLocale())}
                </TableCell>
                <TableCell className="font-semibold">
                  {price(d.average)}
                </TableCell>
                <TableCell>
                  <ColumnMove
                    change={
                      before == null || d.average == null
                        ? null
                        : medianGap(d.average, before)
                    }
                  />
                </TableCell>
                <TableCell>{price(d.low)}</TableCell>
                <TableCell>{price(d.high)}</TableCell>
                {reference && (
                  <>
                    <TableCell>{price(d.reference)}</TableCell>
                    <TableCell>
                      <ColumnMove change={dailyGap(d)} />
                    </TableCell>
                  </>
                )}
                <TableCell>{d.checks}</TableCell>
                {counted && (
                  <>
                    <TableCell>{count(d.raised)}</TableCell>
                    <TableCell>{count(d.cut)}</TableCell>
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

/** Every price a station posted, latest first, with its move. */
function MoveTable({ points }: { points: ReadonlyArray<PricePoint> }) {
  return (
    <Table>
      <TableHeader className={HEAD}>
        <TableRow className="*:text-right">
          <TableHead className={`${FIRST} text-left!`}>
            {m.history_col_from()}
          </TableHead>
          <TableHead>{m.stats_pump()}</TableHead>
          <TableHead>{m.history_col_change()}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {priceMoves(points)
          .reverse()
          .map((move) => (
            <TableRow
              key={move.at}
              className="*:text-right hover:bg-transparent"
            >
              <TableCell className={`${FIRST} text-left!`}>
                {formatDayTime(move.at, getLocale())}
              </TableCell>
              <TableCell className="font-semibold">
                {price(move.price)}
              </TableCell>
              <TableCell>
                <ColumnMove change={move.cents} />
              </TableCell>
            </TableRow>
          ))}
      </TableBody>
    </Table>
  )
}
