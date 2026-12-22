import { useRef, useState } from 'react'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'

export interface Scale {
  min: number
  max: number
  ticks: ReadonlyArray<number>
  format: (value: number) => string
  /** Written once, after the top value. */
  unit?: string
}

interface Readout {
  /** When, or what, the line stands on. */
  title: string
  /** The value that matters first. */
  rows: ReadonlyArray<{ value: string; label?: string }>
}

export interface PlotProps {
  /** Names the chart for people who can't see it. */
  label: string
  scale: Scale
  /** Where each value sits from left to right, 0 to 100. */
  xs: ReadonlyArray<number>
  /** The value to show until another is picked: the latest, by default. */
  rest?: number
  marks: ReadonlyArray<{ x: number; label: string; className?: string }>
  readout: (index: number) => Readout
  /** The most rows a readout has, so its room is always there. */
  lines?: number
  /** Sets the height of the drawing itself. */
  className?: string
  children: (chart: {
    y: (value: number) => number
    active: number
  }) => React.ReactNode
}

/**
 * A chart's frame: scales, and a small sign on a pole that a mouse, a finger
 * or the arrow keys move along it. The sign has its own room above the
 * drawing, so it never hides what it describes.
 */
export function Plot({
  label,
  scale,
  xs,
  rest,
  marks,
  readout,
  lines = 1,
  className,
  children,
}: PlotProps) {
  const box = useRef<HTMLDivElement>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const last = xs.length - 1
  const active = Math.max(0, Math.min(picked ?? rest ?? last, last))
  const x = xs[active] ?? 0
  const y = (value: number) =>
    100 - ((value - scale.min) / (scale.max - scale.min || 1)) * 100
  const { title, rows } = readout(active)
  const [main, ...others] = rows

  const pickAt = (e: React.PointerEvent) => {
    if (!box.current) return
    const { left, width } = box.current.getBoundingClientRect()
    const at = ((e.clientX - left) / width) * 100
    setPicked(
      xs.reduce(
        (best, value, i) =>
          Math.abs(value - at) < Math.abs(xs[best] - at) ? i : best,
        0,
      ),
    )
  }

  return (
    <div className="select-none">
      <div
        className="relative grid pl-10"
        style={{ paddingTop: `${1.25 + lines * 1.125}rem` }}
      >
        <div ref={box} className={cn('relative', className)}>
          {scale.ticks.map((tick, i) => (
            <div
              key={tick}
              className="absolute inset-x-0 border-t border-foreground/10"
              style={{ top: `${y(tick)}%` }}
            >
              <span className="figures absolute right-full -translate-y-1/2 pr-2 text-xs text-muted-foreground">
                {scale.format(tick)}
                {i === scale.ticks.length - 1 && scale.unit}
              </span>
            </div>
          ))}
          <div
            aria-hidden
            className="absolute -top-2 bottom-0 w-0.5 -translate-x-1/2 bg-foreground/30"
            style={{ left: `${x}%` }}
          />
          {children({ y, active })}
          <div
            aria-hidden
            className="pointer-events-none absolute bottom-full mb-1.5 rounded-[10px] bg-foreground px-2.5 py-1 text-[13px] whitespace-nowrap text-background"
            // Slides from its left edge to its right one, to stay on the page.
            style={{ left: `${x}%`, transform: `translateX(-${x}%)` }}
          >
            <span className="font-bold">{main.value}</span>{' '}
            <span className="opacity-75">
              {[main.label, title].filter(Boolean).join(', ')}
            </span>
            {others.map((row) => (
              <span key={row.label ?? row.value} className="block text-xs">
                {row.label && <span className="opacity-75">{row.label} </span>}
                {row.value}
              </span>
            ))}
          </div>
          <div
            role="slider"
            tabIndex={0}
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={Math.max(0, last)}
            aria-valuenow={active}
            aria-valuetext={[
              title,
              ...rows.map((r) => [r.label, r.value].filter(Boolean).join(' ')),
            ].join(', ')}
            className="absolute -inset-x-3 -top-8 -bottom-6 cursor-crosshair touch-pan-y rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onPointerDown={pickAt}
            onPointerMove={pickAt}
            onPointerLeave={(e) => {
              if (e.pointerType === 'mouse') setPicked(null)
            }}
            onBlur={() => setPicked(null)}
            onKeyDown={(e) => {
              const next = {
                ArrowLeft: active - 1,
                ArrowRight: active + 1,
                Home: 0,
                End: last,
              }[e.key]
              if (e.key === 'Escape') setPicked(null)
              if (next == null) return
              e.preventDefault()
              setPicked(Math.max(0, Math.min(next, last)))
            }}
          />
        </div>
      </div>
      <div className="relative mt-2 ml-10 h-4 text-xs text-muted-foreground">
        {marks.map((mark) => (
          <span
            key={mark.x}
            className={cn('absolute whitespace-nowrap', mark.className)}
            style={{
              left: `${mark.x}%`,
              transform: `translateX(-${edge(mark.x)}%)`,
            }}
          >
            {mark.label}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Labels are centred on their mark, except where they'd leave the chart. */
const edge = (x: number) => (x < 4 ? 0 : x > 96 ? 100 : 50)

/** Lines are drawn on a 100 × 100 grid stretched over the plot. */
export function Drawing({ children }: { children: React.ReactNode }) {
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden
      className="pointer-events-none absolute inset-0 size-full overflow-visible *:[vector-effect:non-scaling-stroke]"
    >
      {children}
    </svg>
  )
}

/** The price right now, or the one the sign points at. */
export function Dot({
  x,
  y,
  now = false,
}: {
  x: number
  y: number
  now?: boolean
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'pointer-events-none absolute -translate-1/2 rounded-full border-foreground',
        now
          ? 'size-3.5 border-[2.5px] bg-primary ring-2 ring-card'
          : 'size-2.5 border-2 bg-card',
      )}
      style={{ left: `${x}%`, top: `${y}%` }}
    />
  )
}

/** What each line or colour stands for, and what the numbers are. */
export function Legend({
  unit = m.price_unit(),
  children,
}: {
  unit?: string
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
      {children}
      <span className="sm:ml-auto">{unit}</span>
    </div>
  )
}

const MARKS = {
  line: 'h-[3px] w-4 rounded-full bg-foreground',
  ghost: 'w-4 border-t-2 border-dotted border-muted-foreground',
  band: 'h-3 w-4 rounded-[3px] bg-foreground/12',
  square: 'size-3 rounded-[3px] bg-foreground',
  tick: 'h-3 border-l-2 border-dotted border-foreground',
}

/** One mark of the legend, drawn the way it is on the chart. */
export function Key({
  mark,
  className,
  children,
}: {
  mark: keyof typeof MARKS
  /** Its colour, where it isn't ink. */
  className?: string
  children: React.ReactNode
}) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={cn('shrink-0', MARKS[mark], className)} />
      {children}
    </span>
  )
}
