import { useId } from 'react'
import { cn } from '#/lib/utils'
import type { Sky } from '#/lib/sun'

/** Degrees at the bottom of the band. Night is all the same below that. */
const FLOOR = -25
/** Degrees at the top on a winter day; a higher sun makes room for itself. */
const CEILING = 30

/** Night, dusk and day, by how high the sun is. */
function colourOf(altitude: number) {
  const [from, to, share] =
    altitude < 0
      ? ['night', 'dusk', altitude / 8 + 1]
      : ['dusk', 'day', altitude / 10]
  const percent = Math.round(Math.min(1, Math.max(0, share)) * 100)
  return `color-mix(in oklab, var(--sun-${to}) ${percent}%, var(--sun-${from}))`
}

/** The sky over some hours, and the sun's way through it at one of them. */
export function SkyBand({
  sky: { altitudes },
  hour,
  className,
}: {
  sky: Sky
  /** Where the sun is drawn, in hours from the start. */
  hour: number
  className?: string
}) {
  const id = useId()
  const last = altitudes.length - 1
  const ceiling = Math.max(CEILING, ...altitudes.map((a) => a + 5))
  /** Share of the band's height, from its top. */
  const down = (altitude: number) => (ceiling - altitude) / (ceiling - FLOOR)
  const before = Math.min(last - 1, Math.floor(hour * 2))
  const altitude =
    altitudes[before] +
    (altitudes[before + 1] - altitudes[before]) * (hour * 2 - before)
  const up = altitude > 0
  return (
    <div
      data-strip
      aria-hidden
      className={cn('cursor-crosshair touch-pan-y', className)}
    >
      <div
        // Ends where the strips do, just short of the hour.
        className="absolute inset-0 [clip-path:inset(0_2px_0_0_round_5px)]"
        style={{
          background: `linear-gradient(90deg, ${altitudes.map(colourOf).join(', ')})`,
        }}
      >
        <svg
          viewBox={`0 0 ${last} 1`}
          preserveAspectRatio="none"
          className="absolute inset-0 size-full"
          fill="none"
        >
          <defs>
            {/* Ink over the day's sky, white over the night's. */}
            <linearGradient
              id={id}
              gradientUnits="userSpaceOnUse"
              x1="0"
              x2="0"
              y1="0"
              y2="1"
            >
              <stop offset={down(0)} stopColor="var(--foreground)" />
              <stop offset={down(0)} stopColor="#fff" />
            </linearGradient>
          </defs>
          <path
            d={`M0 ${down(0)}H${last}`}
            vectorEffect="non-scaling-stroke"
            className="stroke-tier-2"
          />
          <path
            d={`M${altitudes.map((a, i) => `${i} ${down(a).toFixed(4)}`).join('L')}`}
            vectorEffect="non-scaling-stroke"
            stroke={`url(#${id})`}
            strokeOpacity="0.6"
            strokeWidth="1.5"
          />
        </svg>
      </div>
      <span
        className={cn(
          'pointer-events-none absolute size-4 -translate-1/2 rounded-full border-[1.5px]',
          up
            ? 'border-primary-foreground bg-primary'
            : 'border-white/50 bg-[color-mix(in_oklab,var(--primary)_60%,var(--sun-night))]',
        )}
        style={{
          left: `${(hour * 200) / last}%`,
          top: `min(${down(altitude) * 100}%, 100% - 0.5rem)`,
        }}
      />
    </div>
  )
}
