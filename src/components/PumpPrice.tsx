import { Badge } from '#/components/ui/badge'
import { formatPrice, formatSignedCents } from '#/lib/format'
import { describeMedianGap } from '#/lib/i18n'
import { medianGap } from '#/lib/pricing'
import { cn } from '#/lib/utils'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'

/** Raised tenths on a pump sign. Read the complete decimal aloud, once. */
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
        'inline-flex shrink-0 font-semibold leading-none tracking-[-0.05em] tabular-nums',
        className,
      )}
    >
      <span className="sr-only">{formatted} ¢/L</span>
      <span aria-hidden>{formatted.slice(0, -2)}</span>
      <span
        aria-hidden
        className="ml-[0.05em] flex flex-col items-center justify-between py-[0.06em]"
      >
        <span className="border-b-[0.075em] px-[0.035em] pb-[0.04em] text-[0.55em] tracking-normal">
          {formatted.slice(-1)}
        </span>
        {unit && (
          <span className="text-[0.24em] font-medium tracking-tight">¢/L</span>
        )}
      </span>
    </span>
  )
}

/** Signed difference for the current comparison group, with a common zero. */
export function MedianGap({
  price,
  median,
  extent,
  className,
}: {
  price: number
  median: number
  /** Desktop rows share the greatest distance from the median as their scale. */
  extent?: number
  className?: string
}) {
  const delta = medianGap(price, median)
  const amount = formatSignedCents(delta, getLocale())
  const label = delta === 0 ? m.at_median() : `${amount} ${m.vs_median()}`
  if (extent != null) {
    const width = extent > 0 ? Math.min(50, (Math.abs(delta) / extent) * 50) : 0
    return (
      <span
        className={cn(
          'flex flex-col items-end gap-1.5 text-xs font-medium tabular-nums',
          delta < 0 && 'text-price-saving',
          className,
        )}
      >
        <span className="sr-only">{describeMedianGap(delta)}</span>
        <span aria-hidden>{delta === 0 ? m.history_col_median() : amount}</span>
        <span aria-hidden className="relative h-1 w-full bg-border">
          <span
            className="absolute inset-y-0 bg-current"
            style={{
              width: `${width}%`,
              left: `${delta < 0 ? 50 - width : 50}%`,
            }}
          />
          <span className="absolute -inset-y-0.5 left-1/2 w-px bg-muted-foreground" />
        </span>
      </span>
    )
  }
  return (
    <Badge
      variant="secondary"
      className={cn(
        'h-auto rounded-none border-0 px-1.5 py-1 text-xs leading-tight tabular-nums',
        delta < 0 && 'bg-tier-0/10 text-price-saving',
        className,
      )}
    >
      <span className="sr-only">{describeMedianGap(delta)}</span>
      <span aria-hidden>{label}</span>
    </Badge>
  )
}

/** The primary price and its comparison stay together, including on the map. */
export function PriceSign({
  price,
  median,
  stale = false,
  compact = false,
  className,
}: {
  price: number
  median?: number | null
  stale?: boolean
  compact?: boolean
  className?: string
}) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 flex-col items-stretch bg-background',
        className,
      )}
    >
      <PumpPrice
        price={price}
        unit={!compact}
        className={cn(
          'justify-center bg-foreground px-[0.2em] py-[0.1em] text-background',
          stale && 'bg-muted text-muted-foreground',
        )}
      />
      {!stale && median != null && (
        <MedianGap
          price={price}
          median={median}
          className={cn('w-full', compact && 'px-1 py-0.5 text-[11px]')}
        />
      )}
    </span>
  )
}
