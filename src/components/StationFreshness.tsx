import { useQuery } from '@tanstack/react-query'
import { StaleNotice } from '#/components/StaleMark'
import { Skeleton } from '#/components/ui/skeleton'
import { useNow } from '#/hooks/use-now'
import { formatRelative } from '#/lib/format'
import { isStale } from '#/lib/history'
import { stationQueryOptions } from '#/lib/history.query'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'

/** Keep variable-length warnings below the actions so a late check can't move a tap target. */
export function StationFreshness({ id }: { id: string }) {
  const { data, isPending } = useQuery(stationQueryOptions(id))
  const now = useNow()
  const station = data?.station

  if (isPending) return <Skeleton className="h-4 w-2/3" />
  if (!station) return null
  if (isStale(station.changedAt, station.seenAt))
    return (
      <StaleNotice
        changedAt={station.changedAt}
        seenAt={station.seenAt}
        trackedSince={data.first}
      />
    )
  return (
    <p className="text-xs text-muted-foreground">
      {(station.changedAt <= data.first
        ? m.prices_unchanged_since_start
        : m.prices_changed)({
        time: formatRelative(
          new Date(station.changedAt * 1000),
          getLocale(),
          now,
        ),
      })}
    </p>
  )
}
