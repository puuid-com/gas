import { cn } from '#/lib/utils'
import type { Level } from '#/lib/price-patterns'

const SPRUCE =
  'M0-62 13-36H7l13 22h-8l14 24H-26l14-24h-8l13-22h-6Z M-3 10h6v8h-6Z'

/** x, y and size of each spruce, by the hill it grows on. */
const FAR = [
  [604, 164, 0.5],
  [632, 169, 0.7],
  [1046, 208, 0.6],
  [1074, 207, 0.75],
] as const
const NEAR = [
  [88, 224, 1],
  [138, 214, 1.3],
  [186, 208, 0.9],
  [498, 236, 0.85],
  [536, 246, 1.15],
  [914, 268, 1.2],
  [952, 272, 0.9],
  [1246, 262, 1],
  [1300, 254, 1.35],
  [1352, 243, 0.95],
] as const

function Spruces({
  at,
  fill,
}: {
  at: ReadonlyArray<readonly [number, number, number]>
  fill: string
}) {
  return at.map(([x, y, size]) => (
    <path
      key={x}
      d={SPRUCE}
      transform={`translate(${x} ${y}) scale(${size})`}
      fill={fill}
    />
  ))
}

/** The sky and hills behind the sign, the colour of today's price. */
export function Landscape({ mood }: { mood: Level }) {
  const far = `var(--hill-${mood}-far)`
  const near = `var(--hill-${mood}-near)`
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      <Stars />
      <span
        className={cn(
          'absolute top-22 right-7 size-14 rounded-full bg-primary sm:right-[12%] lg:right-auto lg:left-[52%] lg:size-20',
          // Dear days end in a big low sun.
          mood === 'high' ? 'lg:top-auto lg:bottom-34 lg:size-28' : 'lg:top-32',
        )}
      />
      <svg
        viewBox="0 0 1440 320"
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-x-0 bottom-0 h-64 w-full sm:h-80"
      >
        <path
          d="M0 176C210 96 420 118 650 178s420 66 790-52v194H0Z"
          fill={far}
        />
        <Spruces at={FAR} fill={far} />
        <path d="M0 246c260-78 500-60 760-4s460 40 680-30v108H0Z" fill={near} />
        <Spruces at={NEAR} fill={near} />
      </svg>
    </div>
  )
}

/** Above the sign and beside the headline, where there's nothing to read. */
const STARS = [
  [35, 5],
  [44, 9],
  [52, 3],
  [61, 7],
  [68, 11],
  [76, 4],
] as const
const WIDE_STARS = [
  [57, 21],
  [63, 30],
  [70, 17],
  [81, 24],
  [88, 14],
  [95, 27],
] as const

/** Dark mode is night. */
function Stars() {
  const stars = (at: ReadonlyArray<readonly [number, number]>, wide = false) =>
    at.map(([x, y], i) => (
      <span
        key={x}
        className={cn(
          'absolute hidden rounded-full bg-foreground/50',
          wide ? 'dark:lg:block' : 'dark:block',
          i % 3 ? 'size-0.5' : 'size-1',
        )}
        style={{ left: `${x}%`, top: `${y}%` }}
      />
    ))
  return (
    <>
      {stars(STARS)}
      {stars(WIDE_STARS, true)}
    </>
  )
}

/** The hill in front, which the rest of the page is printed on. */
export function Foreground() {
  return (
    <svg
      viewBox="0 0 1440 60"
      preserveAspectRatio="none"
      aria-hidden
      className="pointer-events-none absolute inset-x-0 -bottom-px h-10 w-full sm:h-14"
    >
      <path
        d="M0 34C300 2 640 4 960 28s380 18 480 2v30H0Z"
        className="fill-background"
      />
    </svg>
  )
}
