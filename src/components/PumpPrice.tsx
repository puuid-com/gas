import { IconArrowDown, IconArrowUp } from '@tabler/icons-react'
import { formatPrice } from '#/lib/format'
import { cents, describeMedianGap } from '#/lib/i18n'
import { medianGap } from '#/lib/pricing'
import { cn } from '#/lib/utils'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'

/** A price as the sign by the road shows it. Read aloud whole, once. */
export function PumpPrice({
  price,
  unit = false,
  className,
}: {
  price: number
  unit?: boolean
  className?: string
}) {
  const formatted = formatPrice(price, getLocale())
  return (
    <span
      className={cn(
        'figures inline-flex shrink-0 font-bold tracking-[-0.03em]',
        className,
        // After any text size, which would bring its own.
        'leading-none',
      )}
    >
      <span className="sr-only">{formatted} ¢/L</span>
      <span aria-hidden>{formatted.slice(0, -2)}</span>
      <span
        aria-hidden
        className="ml-[0.06em] flex flex-col justify-between pt-[0.07em] pb-[0.1em]"
      >
        <span className="text-[0.55em]">{formatted.slice(-1)}</span>
        {unit && (
          <span className="text-[max(0.25em,0.6875rem)] font-medium tracking-normal">
            ¢/L
          </span>
        )}
      </span>
    </span>
  )
}

/** How a price compares with the ones around it, in words. */
export function MedianGap({
  price,
  median,
  className,
}: {
  price: number
  median: number
  className?: string
}) {
  const delta = medianGap(price, median)
  return (
    <span
      className={cn(
        'text-[13px] font-medium whitespace-nowrap text-muted-foreground',
        delta < 0 && 'text-cheap',
        className,
      )}
    >
      <span className="sr-only">{describeMedianGap(delta)}</span>
      <span aria-hidden>
        {delta === 0
          ? m.gap_same()
          : (delta < 0 ? m.gap_less : m.gap_more)({ amount: cents(delta) })}
      </span>
    </span>
  )
}

const MOVE = 'font-medium whitespace-nowrap'

const moveColour = (change: number) => (change < 0 ? 'text-cheap' : 'text-dear')

/** Which way a price went. */
function Way({ change }: { change: number }) {
  const Arrow = change < 0 ? IconArrowDown : IconArrowUp
  return (
    <>
      <Arrow
        aria-hidden
        className="mr-0.5 inline-block size-[1.15em] stroke-3 align-[-0.2em]"
      />
      <span className="sr-only">
        {change < 0 ? m.history_cut() : m.history_raised()}
      </span>
    </>
  )
}

/** A move in price: an arrow for the way it went, then by how much. */
export function PriceMove({
  change,
  children,
  className,
}: {
  change: number
  /** What it is measured since. */
  children?: React.ReactNode
  className?: string
}) {
  if (change === 0)
    return <span className={cn(MOVE, className)}>{m.stats_no_change()}</span>
  return (
    <span className={cn(MOVE, moveColour(change), className)}>
      <Way change={change} />
      {cents(change)}
      {children && <> {children}</>}
    </span>
  )
}

/** The same, in a column whose heading says these are cents. */
export function ColumnMove({ change }: { change: number | null }) {
  if (change == null) return '—'
  if (change === 0)
    return (
      <span className={cn(MOVE, 'text-muted-foreground')}>
        <span className="sr-only">{m.stats_no_change()}</span>
        <span aria-hidden>=</span>
      </span>
    )
  return (
    <span className={cn(MOVE, moveColour(change))}>
      <Way change={change} />
      {formatPrice(Math.abs(change), getLocale())}
    </span>
  )
}
