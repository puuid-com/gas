import { Dot, Drawing, Key, Legend, Plot } from './Plot'
import { middleOf } from './days'
import { steps } from './paths'
import { priceScale } from './scale'
import { formatDayTime, formatWeekday } from '#/lib/format'
import { hereText, price } from '#/lib/i18n'
import { clock, weekdayOf } from '#/lib/price-patterns'
import { medianGap } from '#/lib/pricing'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { XY } from './paths'
import type { PricePoint } from '#/lib/history'

/** A few days, one check at a time. */
export function ChecksChart({
  points,
  days,
  reference,
  label,
  className,
}: {
  points: ReadonlyArray<PricePoint>
  /** The days to show, all the same width. */
  days: ReadonlyArray<{ at: number }>
  /** The place it's compared with, if any. */
  reference?: string
  label: string
  className?: string
}) {
  const count = days.length
  const checks = points.flatMap((p) => {
    const { noon, progress } = clock(p.at)
    const day = days.findIndex((d) => d.at === noon)
    return day < 0 ? [] : [{ ...p, x: ((day + progress) / count) * 100 }]
  })
  if (!checks.length) return null
  const scale = priceScale(
    checks.flatMap((p) =>
      reference && p.reference != null ? [p.price, p.reference] : [p.price],
    ),
  )
  const latest = checks.length - 1
  return (
    <div className="grid gap-3">
      <Plot
        label={label}
        scale={scale}
        xs={checks.map((p) => p.x)}
        lines={reference ? 2 : 1}
        className={className}
        marks={days.map(({ at }, i) => ({
          x: middleOf(i, count),
          label: formatWeekday(weekdayOf(at), getLocale(), 'short'),
        }))}
        readout={(i) => {
          const check = checks[i]
          return {
            title: formatDayTime(check.at, getLocale()),
            rows: [
              { value: price(check.price) },
              ...(reference && check.reference != null
                ? [
                    {
                      label: `${reference} ${price(check.reference)},`,
                      value: hereText(medianGap(check.price, check.reference)),
                    },
                  ]
                : []),
            ],
          }
        }}
      >
        {({ y, active }) => (
          <>
            {days.slice(1).map(({ at }, i) => (
              <span
                key={at}
                aria-hidden
                className="absolute inset-y-0 border-l border-foreground/10"
                style={{ left: `${((i + 1) / count) * 100}%` }}
              />
            ))}
            <Drawing>
              {reference && (
                <path
                  d={steps(
                    checks.flatMap((p): Array<XY> =>
                      p.reference == null ? [] : [[p.x, y(p.reference)]],
                    ),
                  )}
                  fill="none"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeDasharray="0 5"
                  className="stroke-muted-foreground"
                />
              )}
              <path
                d={steps(checks.map((p): XY => [p.x, y(p.price)]))}
                fill="none"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-foreground"
              />
            </Drawing>
            <Dot now x={checks[latest].x} y={y(checks[latest].price)} />
            {active !== latest && (
              <Dot x={checks[active].x} y={y(checks[active].price)} />
            )}
          </>
        )}
      </Plot>
      <Legend>
        <Key mark="line">{m.trend_checks()}</Key>
        {reference && <Key mark="ghost">{reference}</Key>}
      </Legend>
    </div>
  )
}
