import { RangeToggle } from './RangeToggle'
import { NumbersCard } from './Numbers'
import { Card } from '#/components/Card'
import { Columns } from '#/components/charts/Columns'
import { Key, Legend } from '#/components/charts/Plot'
import {
  columnsOf,
  dateMarks,
  dayTitle,
  middleOf,
} from '#/components/charts/days'
import { changeScale, countScale } from '#/components/charts/scale'
import { formatCents, formatDate, formatDay, formatPrice } from '#/lib/format'
import { cents, daysCount, formatCount, price, tankSaving } from '#/lib/i18n'
import { dailyGap, dailyHistogram } from '#/lib/price-analysis'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { PricePoint } from '#/lib/history'
import type { DayStats } from '#/lib/price-analysis'
import type { DayPrices } from '#/lib/price-patterns'

const HEIGHT = 'h-44'

/** A day by its name, or a week by the day it starts. */
const titleOf = (at: number, weekly: boolean) =>
  weekly
    ? m.history_week_of({ date: formatDay(at, getLocale()) })
    : dayTitle(at)

/** Everything else the prices say, for whoever scrolls this far. */
export function Curious({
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
  /** One pump's prices, rather than the middle of many. */
  ofStation: boolean
}) {
  return (
    <section className="grid gap-4 lg:gap-6">
      <div className="mt-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 px-1 lg:mt-10">
        <div className="grid max-w-prose gap-1.5">
          <h2 className="text-2xl leading-tight font-bold tracking-tight">
            {m.curious_title()}
          </h2>
          <p className="text-pretty text-muted-foreground">
            {m.curious_note()}
          </p>
        </div>
        <RangeToggle />
      </div>
      {/* However many of these there are, they fill their rows. */}
      <div className="grid gap-4 md:flex md:flex-wrap md:*:flex-1 md:*:basis-96 lg:gap-6">
        {reference && stats.comparison && (
          <CompareCard
            days={days}
            comparison={stats.comparison}
            reference={reference}
            ofStation={ofStation}
          />
        )}
        <LevelsCard days={days} stats={stats} />
        {days.some((d) => d.raised != null) && <MovesCard days={days} />}
      </div>
      <NumbersCard
        days={days}
        stats={stats}
        points={points}
        reference={stats.comparison ? reference : undefined}
        ofStation={ofStation}
      />
    </section>
  )
}

/** Dearer or cheaper than around it, day by day. */
function CompareCard({
  days,
  comparison: { mean, below, paired },
  reference,
  ofStation,
}: {
  days: ReadonlyArray<DayPrices>
  comparison: NonNullable<DayStats['comparison']>
  reference: string
  ofStation: boolean
}) {
  const shown = columnsOf(days)
  const weekly = shown !== days
  const title = ofStation ? m.compare_region() : m.compare_quebec()
  const amount = { amount: cents(mean), tank: tankSaving(mean) }
  return (
    <Card
      heading="h3"
      title={title}
      answer={[
        Math.abs(mean) < 0.05
          ? m.compare_same()
          : mean < 0
            ? m.compare_less(amount)
            : m.compare_more(amount),
        m.compare_days({ below, total: paired }),
      ].join(' ')}
    >
      <Columns
        label={title}
        scale={changeScale(shown.flatMap((d) => dailyGap(d) ?? []))}
        lines={2}
        className={HEIGHT}
        columns={shown.map((d) => {
          const gap = dailyGap(d) ?? 0
          return {
            id: d.at,
            bars: [
              { value: gap, className: gap < 0 ? 'bg-tier-0' : 'bg-tier-4' },
            ],
          }
        })}
        marks={dateMarks(shown)}
        readout={(i) => {
          const gap = dailyGap(shown[i])
          return {
            title: titleOf(shown[i].at, weekly),
            rows: [
              {
                value:
                  gap == null
                    ? '—'
                    : gap === 0
                      ? m.stats_here_same()
                      : (gap < 0 ? m.gap_less : m.gap_more)({
                          amount: cents(gap),
                        }),
              },
              { label: reference, value: price(shown[i].reference) },
            ],
          }
        }}
      />
      <Legend>
        <Key mark="square" className="bg-tier-4">
          {m.history_above()}
        </Key>
        <Key mark="square" className="bg-tier-0">
          {m.history_below()}
        </Key>
      </Legend>
    </Card>
  )
}

/** How often each price came up. */
function LevelsCard({
  days,
  stats,
}: {
  days: ReadonlyArray<DayPrices>
  stats: DayStats
}) {
  const locale = getLocale()
  const bins = dailyHistogram(days)
  const latest = days[days.length - 1].average
  const isLatest = ({ low, high }: (typeof bins)[number]) =>
    latest != null && latest >= low && latest <= high
  const every = Math.max(1, Math.ceil((bins.length - 1) / 4))
  const nowAt = bins.findIndex(isLatest)
  return (
    <Card
      heading="h3"
      title={m.levels_title()}
      answer={m.levels_answer({ low: price(stats.q1), high: price(stats.q3) })}
    >
      <Columns
        label={m.levels_title()}
        scale={countScale(bins.map((b) => b.count))}
        rest={nowAt < 0 ? undefined : nowAt}
        className={HEIGHT}
        columns={bins.map((bin) => ({
          id: bin.low,
          bars: [
            {
              value: bin.count,
              className: isLatest(bin) ? 'bg-foreground' : 'bg-tier-2',
            },
          ],
        }))}
        marks={bins.flatMap((bin, i) =>
          i % every === 0
            ? [
                {
                  x: middleOf(i, bins.length),
                  label: formatCents(bin.low, locale),
                },
              ]
            : [],
        )}
        readout={(i) => ({
          title:
            bins[i].low === bins[i].high
              ? formatCents(bins[i].low, locale)
              : `${formatPrice(bins[i].low, locale)} – ${formatCents(bins[i].high, locale)}`,
          rows: [{ value: daysCount(bins[i].count) }],
        })}
      />
      <Legend unit={m.levels_unit()}>
        <Key mark="square">{m.levels_today()}</Key>
        <Key mark="square" className="bg-tier-2">
          {m.levels_other()}
        </Key>
      </Legend>
      <dl className="flex flex-wrap gap-x-6 gap-y-1 border-t pt-4 text-[13px] text-muted-foreground *:flex *:gap-1.5">
        {[
          [m.history_col_average(), stats.mean],
          [m.levels_median(), stats.median],
          [m.levels_deviation(), stats.deviation],
        ].map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className="font-semibold text-foreground">
              {cents(Number(value))}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}

/** How many times stations raised their price, and cut it. */
function MovesCard({ days }: { days: ReadonlyArray<DayPrices> }) {
  const shown = columnsOf(days)
  const weekly = shown !== days
  const moves = ({ raised, cut }: DayPrices) => (raised ?? 0) + (cut ?? 0)
  const busiest = shown.reduce((a, b) => (moves(b) > moves(a) ? b : a))
  return (
    <Card
      heading="h3"
      title={m.moves_title()}
      answer={(weekly ? m.moves_week : m.moves_day)({
        date: formatDate(busiest.at, getLocale()),
        raised: formatCount(busiest.raised ?? 0),
        cut: formatCount(busiest.cut ?? 0),
      })}
    >
      <Columns
        label={m.moves_title()}
        scale={countScale(shown.flatMap((d) => [d.raised ?? 0, -(d.cut ?? 0)]))}
        lines={2}
        className={HEIGHT}
        columns={shown.map((d) => ({
          id: d.at,
          bars: [
            { value: d.raised ?? 0, className: 'bg-tier-4' },
            { value: -(d.cut ?? 0), className: 'bg-tier-0' },
          ],
        }))}
        marks={dateMarks(shown)}
        readout={(i) => ({
          title: titleOf(shown[i].at, weekly),
          rows: [
            {
              label: m.history_raised(),
              value:
                shown[i].raised == null ? '—' : formatCount(shown[i].raised),
            },
            {
              label: m.history_cut(),
              value: shown[i].cut == null ? '—' : formatCount(shown[i].cut),
            },
          ],
        })}
      />
      <Legend unit={m.moves_unit()}>
        <Key mark="square" className="bg-tier-4">
          {m.history_raised()}
        </Key>
        <Key mark="square" className="bg-tier-0">
          {m.history_cut()}
        </Key>
      </Legend>
    </Card>
  )
}
