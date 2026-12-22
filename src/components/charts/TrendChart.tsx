import { IconArrowUp } from '@tabler/icons-react'
import { Dot, Drawing, Key, Legend, Plot } from './Plot'
import { dateMarks, dayTitle, middleOf } from './days'
import { band, curve, runs } from './paths'
import { priceScale } from './scale'
import { cents, hereText, price } from '#/lib/i18n'
import { dailyGap } from '#/lib/price-analysis'
import { m } from '#/paraglide/messages'
import type { XY } from './paths'
import type { DayPrices, Jump } from '#/lib/price-patterns'

/** With more days than this, a jump is one of too many to name. */
const NAMED_DAYS = 90
const NAMED_JUMPS = 4

/** Each day's average, over everything from its lowest to its highest price. */
export function TrendChart({
  days,
  jumps,
  reference,
  label,
  className,
}: {
  days: ReadonlyArray<DayPrices>
  jumps: ReadonlyArray<Jump>
  /** The place it's compared with, if any. */
  reference?: string
  label: string
  className?: string
}) {
  const count = days.length
  const values = days.flatMap((d) =>
    [d.low, d.high, reference ? d.reference : null].filter((v) => v != null),
  )
  const top = Math.max(...values)
  // A little headroom, for the names of the jumps.
  const scale = priceScale([
    ...values,
    top + (top - Math.min(...values)) * (jumps.length ? 0.12 : 0),
  ])
  const named =
    count > NAMED_DAYS
      ? []
      : jumps
          .flatMap((jump) => {
            const i = days.findIndex((d) => d.at === jump.at)
            const high = days[i]?.high
            return high == null
              ? []
              : [{ ...jump, high, x: middleOf(i, count) }]
          })
          .sort((a, b) => b.rise - a.rise)
          .slice(0, NAMED_JUMPS)
  const lines = (
    key: 'low' | 'high' | 'average' | 'reference',
    y: (value: number) => number,
  ) =>
    runs(
      days.map((d, i): XY | null => {
        const value = d[key]
        return value == null ? null : [middleOf(i, count), y(value)]
      }),
    )
  return (
    <div className="grid gap-3">
      <Plot
        label={label}
        scale={scale}
        xs={days.map((_, i) => middleOf(i, count))}
        marks={dateMarks(days)}
        lines={reference ? 3 : 2}
        className={className}
        readout={(i) => {
          const day = days[i]
          const { low, high } = day
          const gap = dailyGap(day)
          return {
            title: dayTitle(day.at),
            rows: [
              { value: price(day.average) },
              // One price all day needs no range.
              ...(low == null || high == null || low === high
                ? []
                : [
                    {
                      value: m.low_to_high({
                        low: price(low),
                        high: price(high),
                      }),
                    },
                  ]),
              ...(reference && gap != null
                ? [
                    {
                      label: `${reference} ${price(day.reference)},`,
                      value: hereText(gap),
                    },
                  ]
                : []),
            ],
          }
        }}
      >
        {({ y, active }) => {
          const { average } = days[active]
          const last = days[count - 1].average
          const lows = lines('low', y)
          return (
            <>
              <Drawing>
                {lines('high', y).map((high, i) => (
                  <path
                    key={high[0][0]}
                    d={band(high, lows[i])}
                    className="fill-foreground/10"
                  />
                ))}
                {reference &&
                  lines('reference', y).map((line) => (
                    <path
                      key={line[0][0]}
                      d={curve(line)}
                      fill="none"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeDasharray="0 5"
                      className="stroke-muted-foreground"
                    />
                  ))}
                {lines('average', y).map((line) => (
                  <path
                    key={line[0][0]}
                    d={curve(line)}
                    fill="none"
                    strokeWidth={3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="stroke-foreground"
                  />
                ))}
              </Drawing>
              {named.map((jump) => (
                <span
                  key={jump.at}
                  aria-hidden
                  className="absolute flex -translate-1/2 items-center text-xs font-semibold whitespace-nowrap text-dear"
                  style={{
                    left: `${jump.x}%`,
                    top: `calc(${y(jump.high)}% - 11px)`,
                  }}
                >
                  <IconArrowUp className="size-3.5 stroke-3" />
                  {cents(jump.rise)}
                </span>
              ))}
              {last != null && (
                <Dot now x={middleOf(count - 1, count)} y={y(last)} />
              )}
              {active !== count - 1 && average != null && (
                <Dot x={middleOf(active, count)} y={y(average)} />
              )}
            </>
          )
        }}
      </Plot>
      <Legend>
        <Key mark="line">{m.trend_average()}</Key>
        <Key mark="band">{m.trend_band()}</Key>
        {reference && <Key mark="ghost">{reference}</Key>}
      </Legend>
    </div>
  )
}
