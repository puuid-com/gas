import { priceColours } from './colours'
import { formatWeekday } from '#/lib/format'
import { price } from '#/lib/i18n'
import { weekdayOf } from '#/lib/price-patterns'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { DayPrices, Standing } from '#/lib/price-patterns'

/** Each day's lowest and highest price, laid out like a weather forecast. */
export function WeekBars({
  days,
  now,
  standing,
}: {
  days: ReadonlyArray<Pick<DayPrices, 'at' | 'low' | 'high'>>
  now: number
  /** Says which prices are low or high, for the colours. */
  standing: Standing | null
}) {
  const known = days.flatMap((d) => [d.low, d.high].filter((v) => v != null))
  const min = Math.min(...known)
  const span = Math.max(...known) - min || 1
  const at = (value: number) => ((value - min) / span) * 100
  const colours = standing ? priceColours(standing, at) : 'var(--tier-2)'
  return (
    <ul className="grid">
      {days.map((day, i) => {
        const today = i === days.length - 1
        const { low, high } = day
        return (
          <li
            key={day.at}
            className="figures grid h-10 grid-cols-[5rem_2.5rem_1fr_2.5rem] items-center gap-3 border-t text-sm first:border-0 lg:grid-cols-[5.5rem_2.5rem_1fr_2.5rem] lg:gap-4 lg:text-base"
          >
            <span
              className={today ? 'font-semibold' : 'first-letter:uppercase'}
            >
              {today
                ? m.history_today_short()
                : formatWeekday(weekdayOf(day.at), getLocale())}
            </span>
            {low == null || high == null ? (
              <span className="col-span-3 text-muted-foreground">—</span>
            ) : (
              <>
                <span className="text-right text-muted-foreground">
                  <span className="sr-only">{m.history_lowest()} </span>
                  {price(low)}
                </span>
                <span
                  aria-hidden
                  className="relative h-2 rounded-full bg-secondary"
                >
                  <span
                    className="absolute inset-0"
                    style={{
                      background: colours,
                      clipPath: `inset(0 min(${100 - at(high)}%, 100% - 8px) 0 min(${at(low)}%, 100% - 8px) round 99px)`,
                    }}
                  />
                  {today && (
                    <span
                      className="absolute top-1/2 size-3.5 -translate-1/2 rounded-full border-[2.5px] border-foreground bg-primary ring-2 ring-card"
                      style={{ left: `${at(now)}%` }}
                    />
                  )}
                </span>
                <span className="text-right font-medium">
                  <span className="sr-only">{m.history_highest()} </span>
                  {price(high)}
                </span>
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}
