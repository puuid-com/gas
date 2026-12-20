import { Delta, Key } from './parts'
import { formatDay } from '#/lib/format'
import { cents, price, tankDollars } from '#/lib/i18n'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { DayStats } from '#/lib/price-analysis'

function Metric({
  label,
  children,
}: {
  label: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-2 border-b py-2.5 last:border-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium tabular-nums">{children}</dd>
    </div>
  )
}

export function PeriodStats({ stats }: { stats: DayStats }) {
  const locale = getLocale()
  return (
    <div className="text-[13px]">
      <h3 className="flex justify-between font-semibold">
        {m.history_daily_stats()}{' '}
        <span className="font-normal text-muted-foreground">¢/L</span>
      </h3>
      <dl>
        <Metric label={m.history_col_average()}>{price(stats.mean)}</Metric>
        <Metric label={m.history_col_median()}>{price(stats.median)}</Metric>
        <Metric label={m.history_middle_half()}>
          {price(stats.q1)} – {price(stats.q3)}
        </Metric>
        <Metric label={m.history_std_dev()}>{price(stats.deviation)}</Metric>
      </dl>
      <h3 className="mt-4 font-semibold">{m.history_recorded()}</h3>
      <dl>
        <Metric
          label={`${m.history_lowest()} · ${formatDay(stats.low.at, locale)}`}
        >
          {price(stats.low.price)}
        </Metric>
        <Metric
          label={`${m.history_highest()} · ${formatDay(stats.high.at, locale)}`}
        >
          {price(stats.high.price)}
        </Metric>
      </dl>
    </div>
  )
}

export function ComparisonStats({
  comparison,
  place,
}: {
  comparison: NonNullable<DayStats['comparison']>
  place: string
}) {
  const { paired, below, above, equal, mean } = comparison
  const groups = [
    { label: m.history_below(), count: below, mark: 'bg-tier-0' },
    { label: m.history_equal(), count: equal, mark: 'bg-tier-2' },
    { label: m.history_above(), count: above, mark: 'bg-tier-4' },
  ]
  return (
    <div className="text-[13px]">
      <h3 className="font-semibold">{m.history_average_gap()}</h3>
      <p className="mt-1 text-2xl font-semibold tracking-tight">
        <Delta cents={mean} />
      </p>
      <p className="mt-1 text-muted-foreground">
        {Math.abs(mean) < 0.05 ? (
          m.history_gap_same({ place })
        ) : (
          <>
            {(mean < 0 ? m.history_gap_below : m.history_gap_above)({
              place,
              amount: cents(mean),
            })}{' '}
            {tankDollars(mean)}.
          </>
        )}
      </p>
      <h3 className="mt-5 font-semibold">
        {m.history_paired({ count: paired })}
      </h3>
      <div className="mt-2 flex h-2" aria-hidden>
        {groups.map(({ mark, count }) => (
          <span key={mark} className={mark} style={{ flex: count }} />
        ))}
      </div>
      <dl>
        {groups.map(({ label, count, mark }) => (
          <Metric key={mark} label={<Key mark={mark}>{label}</Key>}>
            {count}{' '}
            <span className="ml-2 inline-block w-12 text-right text-muted-foreground">
              {Math.round((count * 100) / paired)}%
            </span>
          </Metric>
        ))}
      </dl>
    </div>
  )
}
