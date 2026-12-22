import { Skeleton } from '#/components/ui/skeleton'
import { m } from '#/paraglide/messages'

/** Rows on their way, taking the place they will. */
export function RowSkeletons({ count }: { count: number }) {
  return (
    <div aria-busy="true" aria-label={m.loading_prices()} className="grid">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="station-row h-19">
          <div className="grid gap-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-4/5" />
          </div>
          <Skeleton className="h-8 w-16" />
          <Skeleton className="size-12 rounded-full" />
        </div>
      ))}
    </div>
  )
}
