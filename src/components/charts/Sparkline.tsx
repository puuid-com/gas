import { Drawing } from './Plot'
import { curve } from './paths'
import { cn } from '#/lib/utils'
import type { XY } from './paths'

/** A month in a line, on its own scale. The numbers beside it say how much. */
export function Sparkline({
  values,
  className,
}: {
  values: ReadonlyArray<number>
  className?: string
}) {
  if (values.length < 2) return null
  const low = Math.min(...values)
  const span = Math.max(...values) - low || 1
  const points = values.map((value, i): XY => [
    (i / (values.length - 1)) * 100,
    100 - ((value - low) / span) * 100,
  ])
  const last = points[points.length - 1]
  return (
    <span aria-hidden className={cn('relative block', className)}>
      <Drawing>
        <path
          d={curve(points)}
          fill="none"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="stroke-muted-foreground"
        />
      </Drawing>
      <span
        className="absolute size-2 -translate-1/2 rounded-full bg-foreground"
        style={{ left: `${last[0]}%`, top: `${last[1]}%` }}
      />
    </span>
  )
}
