import { Card } from '#/components/Card'
import { HoursChart } from '#/components/charts/HoursChart'
import { SlideChart } from '#/components/charts/SlideChart'
import { formatDate, formatHour, formatWeekday } from '#/lib/format'
import { cents, daysCount, hourName } from '#/lib/i18n'
import { BLOCK_HOURS, hourlyPrices, weekPattern } from '#/lib/price-patterns'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { PricePoint } from '#/lib/history'
import type { Jump, PatternCell, dailySwing } from '#/lib/price-patterns'

/** Today against the hours it usually rises and falls. */
export function HoursCard({
  points,
  swing,
}: {
  points: ReadonlyArray<PricePoint>
  swing: ReturnType<typeof dailySwing>
}) {
  return (
    <Card
      title={m.hours_title()}
      answer={
        !swing
          ? m.when_short()
          : !swing.reliable
            ? m.when_flat()
            : [
                m.when_best({
                  cheap: hourName(swing.cheap),
                  dear: hourName(swing.dear),
                  amount: cents(swing.cents),
                }),
                m.hours_true({ lower: swing.lower, total: swing.total }),
              ].join(' ')
      }
    >
      <HoursChart
        hours={hourlyPrices(points)}
        cheapest={swing?.reliable ? swing.cheap : undefined}
        label={m.hours_title()}
        className="h-44"
      />
    </Card>
  )
}

/** A moment this far below its week's average, this often, is worth the wait. */
const WORTH_CENTS = 1
const RELIABLE = 0.75

/** How each part of the week usually compares, and the one to wait for. */
export function DaysCard({ points }: { points: ReadonlyArray<PricePoint> }) {
  const pattern = weekPattern(points)
  if (!pattern) return <Card title={m.days_title()} answer={m.days_wait()} />
  const best = pattern.reduce((a, b) => (b.average < a.average ? b : a))
  const worst = pattern.reduce((a, b) => (b.average > a.average ? b : a))
  const reliable =
    best.average <= -WORTH_CENTS && best.below >= best.weeks * RELIABLE
  const moment = ({ weekday, hour }: PatternCell) => ({
    day: formatWeekday(weekday, getLocale()),
    from: hourName(hour),
    to: hourName(hour + BLOCK_HOURS),
  })
  return (
    <Card
      title={m.days_title()}
      answer={
        reliable
          ? [
              m.days_best({ ...moment(best), amount: cents(best.average) }),
              m.days_worst(moment(worst)),
            ].join(' ')
          : m.days_flat()
      }
    >
      <WeekGrid pattern={pattern} best={reliable ? best : undefined} />
      <p className="text-[13px] text-muted-foreground">
        {m.days_unit({ weeks: Math.max(...pattern.map((c) => c.weeks)) })}
      </p>
    </Card>
  )
}

function WeekGrid({
  pattern,
  best,
}: {
  pattern: ReadonlyArray<PatternCell>
  best?: PatternCell
}) {
  const locale = getLocale()
  // Below a cent either way the colour stays faint, however flat the week.
  const extent = Math.max(3, ...pattern.map((c) => Math.abs(c.average)))
  const blocks = [...new Set(pattern.map((c) => c.hour))]
  return (
    <table className="figures -mx-1 w-[calc(100%+0.5rem)] table-fixed border-separate border-spacing-1 text-center">
      <thead>
        <tr>
          <td className="w-14 sm:w-28" />
          {Array.from({ length: 7 }, (_, weekday) => (
            <th
              key={weekday}
              scope="col"
              className="pb-0.5 text-[13px] font-medium text-muted-foreground"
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
              className="text-left text-[13px] leading-tight font-medium text-muted-foreground"
            >
              {formatHour(hour, locale)}
              <span className="max-sm:sr-only">
                {' – '}
                {formatHour((hour + BLOCK_HOURS) % 24, locale)}
              </span>
            </th>
            {pattern
              .filter((c) => c.hour === hour)
              .map((c) => (
                <td
                  key={c.weekday}
                  className={cn(
                    'rounded-lg text-sm font-medium',
                    blocks.length > 3 ? 'h-9' : 'h-14',
                    c === best && 'font-bold ring-2 ring-foreground',
                  )}
                  style={{
                    background: `color-mix(in oklab, var(${c.average < 0 ? '--tier-0' : '--tier-4'}) ${Math.round((Math.abs(c.average) / extent) * 45)}%, var(--muted))`,
                  }}
                >
                  {wholeCents(c.average)}
                </td>
              ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** "+2", "−1" or "0": enough to compare days at a glance. */
function wholeCents(change: number) {
  const whole = Math.round(change)
  return whole === 0 ? '0' : `${whole > 0 ? '+' : '−'}${Math.abs(whole)}`
}

/** Where the slide since the last jump stands beside the ones before. */
export function SlideCard({ jumps }: { jumps: ReadonlyArray<Jump> }) {
  const [before, current] = jumps.slice(-2)
  const down = current.slide[current.slide.length - 1]
  const since = {
    amount: cents(down),
    days: daysCount(current.slide.length - 1),
    rise: cents(current.rise),
    date: formatDate(current.at, getLocale()),
  }
  return (
    <Card
      title={m.slide_title()}
      answer={[
        down < -0.05 ? m.slide_down(since) : m.slide_flat(since),
        m.slide_before({
          amount: cents(Math.min(...before.slide)),
          days: daysCount(before.slide.length - 1),
        }),
      ].join(' ')}
    >
      <SlideChart jumps={jumps} label={m.slide_title()} />
    </Card>
  )
}
