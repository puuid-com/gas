import { useRef, useState } from 'react'
import { SkyBand } from '#/components/charts/Sky'
import { stretches } from '#/lib/price-strips'
import { price } from '#/lib/i18n'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { StripScale } from '#/lib/price-strips'
import type { Sky } from '#/lib/sun'

export interface StripRow {
  id: string | number
  /** What it's called, read aloud and in the text beside the strip. */
  label: string
  name: React.ReactNode
  /** The price at each hour. */
  prices: ReadonlyArray<number | null>
  /** The price beside the strip until an hour is picked. */
  rest: number
  faded?: boolean
  /** When the sun rises or sets, in hours from the start. */
  turns?: ReadonlyArray<number>
}

export interface StripSun {
  name: React.ReactNode
  /** Null while it isn't known where the place is. */
  sky: Sky | null
  /** Where the sun is until an hour is picked, in hours from the start. */
  now: number
}

const COLUMNS =
  'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[var(--names)_minmax(0,1fr)_5rem]'
/** Under the name on a phone, beside it from there. */
const STRIP =
  'col-span-2 row-start-2 sm:col-span-1 sm:col-start-2 sm:row-start-1'
const PRICE = 'col-start-2 text-right sm:col-start-3'

/**
 * One row per place or per day, one column per hour. The price is written on
 * its colour for as long as it lasted. A mouse, a finger or the arrow keys pick
 * an hour, and the prices on the right become the ones at that hour.
 */
export function Strips({
  label,
  rows,
  sun,
  scale,
  marks,
  rest,
  hourTitle,
  names,
}: {
  /** Names the chart for people who can't see it. */
  label: string
  rows: ReadonlyArray<StripRow>
  /** The sun over the same hours, above the rows. */
  sun?: StripSun
  scale: StripScale
  marks: ReadonlyArray<{ hour: number; label: string; strong?: boolean }>
  /** What the prices on the right are until an hour is picked. */
  rest: string
  hourTitle: (hour: number) => string
  /** How wide names are beside the strips. */
  names: string
}) {
  const slider = useRef<HTMLDivElement>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const count = rows[0]?.prices.length ?? 0
  const active = picked != null && picked < count ? picked : null
  const valueOf = (row: StripRow) =>
    active == null ? row.rest : row.prices[active]
  const title = active == null ? rest : hourTitle(active)
  const at = (hour: number) => `${(hour / count) * 100}%`

  const pickAt = (e: React.PointerEvent) => {
    const strip = (e.target as Element).closest('[data-strip]')
    if (!strip) return
    const { left, width } = strip.getBoundingClientRect()
    const hour = Math.floor(((e.clientX - left) / width) * count)
    setPicked(Math.max(0, Math.min(hour, count - 1)))
  }

  return (
    <div
      className="select-none"
      style={{ '--names': names } as React.CSSProperties}
      onPointerDown={(e) => {
        pickAt(e)
        // Tapping anywhere else then lets go of the hour.
        if ((e.target as Element).closest('[data-strip]')) {
          e.preventDefault()
          slider.current?.focus({ preventScroll: true })
        }
      }}
      onPointerMove={pickAt}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') setPicked(null)
      }}
    >
      <div className={cn(COLUMNS, 'mb-1 text-[13px] text-muted-foreground')}>
        <span
          aria-hidden
          className={cn(
            PRICE,
            'row-start-1 whitespace-nowrap',
            active != null && 'font-semibold text-foreground',
          )}
        >
          {title}
        </span>
        <div
          ref={slider}
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={Math.max(0, count - 1)}
          aria-valuenow={active ?? count - 1}
          aria-valuetext={[
            title,
            ...rows.map((row) => `${row.label} ${price(valueOf(row))}`),
          ].join(', ')}
          className={cn(
            STRIP,
            'relative h-5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring',
          )}
          onBlur={() => setPicked(null)}
          onKeyDown={(e) => {
            const from = active ?? count
            const next = {
              ArrowLeft: from - 1,
              ArrowRight: from + 1,
              Home: 0,
              End: count - 1,
            }[e.key]
            if (e.key === 'Escape') setPicked(null)
            if (next == null) return
            e.preventDefault()
            setPicked(Math.max(0, Math.min(next, count - 1)))
          }}
        >
          {marks.map((mark) => (
            <span
              key={mark.hour}
              className={cn(
                'absolute -translate-x-1/2 whitespace-nowrap',
                mark.strong && 'font-semibold text-foreground',
              )}
              style={{ left: at(mark.hour) }}
            >
              {mark.label}
            </span>
          ))}
        </div>
      </div>
      {sun && (
        <div className={cn(COLUMNS, 'mb-2.5 gap-y-1 sm:mb-1')}>
          <div className="col-start-1 row-start-1 min-w-0">{sun.name}</div>
          {sun.sky ? (
            <SkyBand
              sky={sun.sky}
              hour={active == null ? sun.now : active + 0.5}
              className={cn(STRIP, 'relative h-11')}
            />
          ) : (
            <span className={cn(STRIP, 'h-11 rounded-[5px] bg-muted')} />
          )}
        </div>
      )}
      <ol className="grid gap-2.5 sm:gap-1">
        {rows.map((row) => (
          <li key={row.id} className={cn(COLUMNS, 'gap-y-1')}>
            <div className="col-start-1 row-start-1 min-w-0">{row.name}</div>
            <div
              data-strip
              aria-hidden
              className={cn(
                STRIP,
                'relative h-9 cursor-crosshair touch-pan-y',
                row.faded && 'opacity-45',
              )}
            >
              {stretches(row.prices).map(({ start, end, price: value }) => (
                <span
                  key={start}
                  className="@container absolute inset-y-0 grid place-items-center rounded-[5px]"
                  style={{
                    left: at(start),
                    width: `calc(${at(end - start)} - 2px)`,
                    background: colourOf(value, scale),
                  }}
                >
                  <span className="figures text-xs font-semibold @max-[1.9rem]:hidden">
                    {price(value)}
                  </span>
                </span>
              ))}
              {row.turns?.map((hour) => (
                <Turn key={hour} left={at(hour)} />
              ))}
              {active != null && (
                <span
                  className="pointer-events-none absolute -inset-y-0.5 w-0.5 -translate-x-1/2 rounded-full bg-foreground"
                  style={{ left: at(active + 0.5) }}
                />
              )}
            </div>
            <span
              className={cn(
                PRICE,
                'figures row-start-1 text-lg leading-none font-bold',
                row.faded && 'text-muted-foreground',
              )}
            >
              {price(valueOf(row))}
            </span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="h-3 w-16 rounded-[3px]"
            style={{
              background: `linear-gradient(90deg, ${[-1, 0, 1]
                .map((gap) => colourOf(gap, { middle: 0, extent: 1 }))
                .join(', ')})`,
            }}
          />
          {m.strips_scale()}
        </span>
        <span>{m.strips_hint()}</span>
        <span className="sm:ml-auto">{m.price_unit()}</span>
      </div>
    </div>
  )
}

/** Sunrise or sunset, above and below the price so both can be read. */
const Turn = ({ left }: { left: string }) => (
  <span
    className="pointer-events-none absolute -inset-y-0.5 flex w-px -translate-x-1/2 flex-col justify-between"
    style={{ left }}
  >
    <span className="h-2 bg-foreground/60" />
    <span className="h-2 bg-foreground/60" />
  </span>
)

/** Grey in the middle, greener the cheaper and redder the dearer. */
function colourOf(value: number, { middle, extent }: StripScale) {
  const gap = (value - middle) / extent
  const share = Math.round(Math.min(1, Math.abs(gap)) * 48)
  return `color-mix(in oklab, var(${gap < 0 ? '--tier-0' : '--tier-4'}) ${share}%, var(--secondary))`
}
