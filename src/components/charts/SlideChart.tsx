import { Dot, Drawing, Key, Legend, Plot } from './Plot'
import { curve } from './paths'
import { changeScale } from './scale'
import { formatDay, formatSignedCents } from '#/lib/format'
import { daysCount } from '#/lib/i18n'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { XY } from './paths'
import type { Jump } from '#/lib/price-patterns'

/** How many slides are drawn, the one going on now included. */
const SHOWN = 4

/** How the price came down after each jump, the latest one in front. */
export function SlideChart({
  jumps,
  label,
}: {
  jumps: ReadonlyArray<Jump>
  label: string
}) {
  const shown = jumps.slice(-SHOWN).reverse()
  const [current, ...past] = shown
  const length = Math.max(...shown.map((j) => j.slide.length))
  const x = (day: number) => (day / Math.max(1, length - 1)) * 100
  const scale = changeScale(shown.flatMap((j) => j.slide))
  const line = ({ slide }: Jump, y: (value: number) => number) =>
    curve(slide.map((change, day): XY => [x(day), y(change)]))
  const today = current.slide.length - 1
  const step = Math.max(1, Math.ceil((length - 1) / 4))
  return (
    <div className="grid gap-3">
      <Plot
        label={label}
        scale={scale}
        xs={Array.from({ length }, (_, day) => x(day))}
        rest={today}
        lines={2}
        className="h-40"
        marks={Array.from({ length }, (_, day) => day)
          .filter((day) => day % step === 0)
          .map((day) => ({
            x: x(day),
            label: day ? m.stale_days({ days: day }) : m.history_jump(),
          }))}
        readout={(day) => {
          const [first, ...others] = shown
            .filter((j) => day < j.slide.length)
            .map((j) => ({
              label: m.slide_jump_of({ date: formatDay(j.at, getLocale()) }),
              value: formatSignedCents(j.slide[day], getLocale()),
            }))
          return {
            title: day
              ? m.slide_after({ days: daysCount(day) })
              : m.slide_top(),
            // The one going on now needs no name: the title is about it.
            rows: [
              day < current.slide.length ? { value: first.value } : first,
              ...others.slice(0, 1),
            ],
          }
        }}
      >
        {({ y, active }) => (
          <>
            <Drawing>
              {past.map((jump) => (
                <path
                  key={jump.at}
                  d={line(jump, y)}
                  fill="none"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="stroke-muted-foreground/60"
                />
              ))}
              <path
                d={line(current, y)}
                fill="none"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-foreground"
              />
            </Drawing>
            <Dot now x={x(today)} y={y(current.slide[today])} />
            {active < today && (
              <Dot x={x(active)} y={y(current.slide[active])} />
            )}
          </>
        )}
      </Plot>
      <Legend unit={m.slide_unit()}>
        <Key mark="line">{m.slide_now()}</Key>
        <Key mark="line" className="h-0.5 bg-muted-foreground/60">
          {m.slide_past()}
        </Key>
      </Legend>
    </div>
  )
}
