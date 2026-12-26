import { Dot, Drawing, Key, Legend, Plot } from './Plot'
import { curve } from './paths'
import { priceScale } from './scale'
import { hourName, price } from '#/lib/i18n'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { XY } from './paths'
import type { HourPrices } from '#/lib/price-patterns'

const middle = (hour: number) => ((hour + 0.5) / 24) * 100
const MARKS = [0, 6, 12, 18]

/** Today hour by hour, over yesterday and what each hour usually costs. */
export function HoursChart({
  hours,
  cheapest,
  label,
  className = 'h-40',
}: {
  hours: ReadonlyArray<HourPrices>
  /** The hours worth waiting for, if any are. They can go past midnight. */
  cheapest?: { from: number; to: number }
  label: string
  className?: string
}) {
  const values = hours.flatMap((h) =>
    [h.today, h.yesterday, ...(h.usual ?? [])].filter((v) => v != null),
  )
  if (!values.length) return null
  const scale = priceScale(values)
  const now = hours.filter((h) => h.today != null).at(-1)?.hour ?? 0
  const line = (key: 'today' | 'yesterday', y: (value: number) => number) =>
    curve(
      hours.flatMap((h): Array<XY> => {
        const value = h[key]
        return value == null ? [] : [[middle(h.hour), y(value)]]
      }),
    )
  const usual = hours.some((h) => h.usual)
  const start = cheapest?.from
  const isCheapest = (hour: number) =>
    cheapest != null &&
    (hour - cheapest.from + 24) % 24 <= (cheapest.to - cheapest.from + 24) % 24
  const yesterday = hours.some((h) => h.yesterday != null)
  return (
    <div className="@container grid gap-3">
      <Plot
        label={label}
        scale={scale}
        xs={hours.map((h) => middle(h.hour))}
        rest={now}
        lines={usual ? 2 : 1}
        className={className}
        marks={[
          ...MARKS.filter(
            (hour) => start == null || Math.abs(hour - start) > 2,
          ).map((hour) => ({
            x: middle(hour),
            label: hourName(hour),
            // The first label can use the space below the vertical axis.
            className: cn(
              hour === 0 && '-translate-x-1/2',
              start != null && Math.abs(hour - start) < 5 && '@max-sm:hidden',
            ),
          })),
          ...(start == null
            ? []
            : [
                {
                  x: middle(start),
                  label: hourName(start),
                  className: cn(
                    'font-semibold text-cheap',
                    start === 0 && '-translate-x-1/2',
                  ),
                },
              ]),
        ]}
        readout={(i) => {
          const hour = hours[i]
          const [value, day] =
            hour.today != null
              ? [hour.today, m.history_today()]
              : [hour.yesterday, m.history_yesterday()]
          return {
            title: `${day}, ${hourName(hour.hour)}`,
            rows: [
              { value: price(value) },
              ...(hour.usual
                ? [
                    {
                      label: m.history_hour_usual(),
                      value: hour.usual.map((v) => price(v)).join(' – '),
                    },
                  ]
                : []),
            ],
          }
        }}
      >
        {({ y, active }) => {
          const { today, yesterday: before } = hours[active]
          const value = today ?? before
          return (
            <>
              {hours.map(
                ({ hour, usual: range }) =>
                  range && (
                    <span
                      key={hour}
                      aria-hidden
                      className={cn(
                        'absolute min-h-1 w-[3.2%] -translate-x-1/2 rounded-[3px]',
                        isCheapest(hour) ? 'bg-cheap/45' : 'bg-foreground/12',
                      )}
                      style={{
                        left: `${middle(hour)}%`,
                        top: `${y(range[1])}%`,
                        bottom: `${100 - y(range[0])}%`,
                      }}
                    />
                  ),
              )}
              <Drawing>
                <path
                  d={line('yesterday', y)}
                  fill="none"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeDasharray="0 5"
                  className="stroke-muted-foreground"
                />
                <path
                  d={line('today', y)}
                  fill="none"
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="stroke-foreground"
                />
              </Drawing>
              {hours[now].today != null && (
                <Dot now x={middle(now)} y={y(hours[now].today)} />
              )}
              {active !== now && value != null && (
                <Dot x={middle(active)} y={y(value)} />
              )}
            </>
          )
        }}
      </Plot>
      <Legend>
        <Key mark="line">{m.history_today()}</Key>
        {yesterday && <Key mark="ghost">{m.history_yesterday()}</Key>}
        {usual && <Key mark="band">{m.history_hour_usual()}</Key>}
        {usual && cheapest && (
          <Key mark="band" className="bg-cheap/45">
            {m.hours_cheapest()}
          </Key>
        )}
      </Legend>
    </div>
  )
}
