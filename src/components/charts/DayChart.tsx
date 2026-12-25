import { Dot, Drawing, Plot } from './Plot'
import { curve } from './paths'
import { priceScale } from './scale'
import { hourName, price } from '#/lib/i18n'
import { m } from '#/paraglide/messages'

const middle = (hour: number) => ((hour + 0.5) / 24) * 100
const MARKS = [0, 6, 12, 18]

/** One day hour by hour, with its sign on the first of its cheapest hours. */
export function DayChart({
  hours,
  label,
}: {
  /** The price at each hour, from midnight; null without a reading. */
  hours: ReadonlyArray<number | null>
  label: string
}) {
  const known = hours.flatMap((value, hour) =>
    value == null ? [] : [{ hour, value }],
  )
  const prices = known.map((h) => h.value)
  const lowest = Math.min(...prices)
  return (
    <Plot
      label={label}
      scale={priceScale(prices)}
      xs={known.map((h) => middle(h.hour))}
      rest={prices.indexOf(lowest)}
      className="h-24"
      marks={MARKS.map((hour) => ({
        x: middle(hour),
        label: hourName(hour),
        // The first label can use the space below the vertical axis.
        className: hour === 0 ? '-translate-x-1/2' : undefined,
      }))}
      readout={(i) => ({
        title: hourName(known[i].hour),
        rows: [
          {
            value: price(known[i].value),
            label: known[i].value === lowest ? m.history_lowest() : undefined,
          },
        ],
      })}
    >
      {({ y, active }) => (
        <>
          <Drawing>
            <path
              d={curve(known.map((h) => [middle(h.hour), y(h.value)]))}
              fill="none"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="stroke-foreground"
            />
          </Drawing>
          <Dot x={middle(known[active].hour)} y={y(known[active].value)} />
        </>
      )}
    </Plot>
  )
}
