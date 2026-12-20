import { Skeleton } from '#/components/ui/skeleton'
import { formatPrice } from '#/lib/format'
import { cn } from '#/lib/utils'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { RegionStat } from '#/lib/pricing'

export function PriceRange({
  range,
  className,
}: {
  range: Pick<RegionStat, 'min' | 'median' | 'max'> | null
  className?: string
}) {
  const values = [
    { label: m.history_lowest(), price: range?.min },
    { label: m.history_col_median(), price: range?.median },
    { label: m.history_highest(), price: range?.max },
  ]
  return (
    <dl className={cn('grid grid-cols-3 tabular-nums', className)}>
      {values.map(({ label, price }) => (
        <div key={label}>
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 text-xl xl:text-2xl font-semibold tracking-tight">
            {price == null ? (
              <div className="flex h-lh items-center">
                <Skeleton className="h-5 w-14" />
              </div>
            ) : (
              <>
                {formatPrice(price, getLocale())}{' '}
                <span className="text-xs font-normal text-muted-foreground">
                  ¢/L
                </span>
              </>
            )}
          </dd>
        </div>
      ))}
    </dl>
  )
}
