import { IconList } from '@tabler/icons-react'
import { DriveButton } from '#/components/DriveButton'
import { MapLegend } from '#/components/MapLegend'
import { RoadStrip } from '#/components/RoadStrip'
import {
  CorridorToggle,
  TripStatus,
  TripStopRow,
  corridorSummary,
  routeSummary,
} from '#/components/TripParts'
import { Button } from '#/components/ui/button'
import { useSelector } from '@tanstack/react-store'
import { StationRowSkeleton } from '#/components/StationRow'
import { Skeleton } from '#/components/ui/skeleton'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import type { Trip } from '#/hooks/use-trip'
import { tripStore } from '#/stores/trip'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'

const SHOWN = 3

/** The map's card while a trip is on: the cheapest stations along the route. */
export function TripCard({
  trip,
  collapsed = false,
  onSeeList,
}: {
  trip?: Trip
  collapsed?: boolean
  onSeeList: () => void
}) {
  const { toName } = useAppSearch()
  const corridorKm = useSelector(tripStore, (s) => s.corridorKm)
  const along = trip?.along
  const summary = trip && routeSummary(trip)
  const pending = !trip || trip.pending

  return (
    <section className="flex flex-col">
      <div className="flex items-center gap-2 px-4 pt-1 lg:pt-3">
        <div className="min-w-0 flex-1">
          <h2 className="line-clamp-2 text-base leading-tight font-semibold tracking-tight">
            {m.trip_title({ place: toName ?? m.trip_to() })}
          </h2>
          {pending ? (
            <div className="flex h-5 items-center">
              <Skeleton className="h-3 w-28" />
            </div>
          ) : (
            summary && (
              <p className="truncate text-sm text-muted-foreground tabular-nums">
                {summary}
              </p>
            )
          )}
        </div>
        <DriveButton />
      </div>

      <div
        className={cn(
          'flex min-h-8 items-center gap-2 px-4 py-3',
          collapsed && 'max-lg:hidden',
        )}
      >
        <CorridorToggle value={corridorKm} />
        {pending && <Skeleton className="h-3 w-28" />}
        {along && (
          <p className="truncate text-sm text-muted-foreground tabular-nums">
            {corridorSummary(along)}
          </p>
        )}
      </div>

      {pending ? (
        <div aria-busy="true" aria-label={m.trip_loading()}>
          <div className="flex flex-col gap-1.5 px-4 pt-1 pb-2">
            <Skeleton className="h-4" />
            <div className="flex h-4 items-center justify-between">
              <Skeleton className="h-3 w-10" />
              <Skeleton className="h-3 w-12" />
              <Skeleton className="h-3 w-14" />
            </div>
          </div>
          <StationRowSkeleton />
          <div className={cn(collapsed && 'max-lg:hidden')}>
            <StationRowSkeleton />
            <StationRowSkeleton />
            <div className="flex h-12 items-center border-t px-4">
              <Skeleton className="h-4 w-20" />
            </div>
          </div>
        </div>
      ) : (
        <TripStops trip={trip} collapsed={collapsed} onSeeList={onSeeList} />
      )}

      <MapLegend
        scope="route"
        className={cn('border-t px-4 py-2', collapsed && 'max-lg:hidden')}
      />
    </section>
  )
}

function TripStops({
  trip,
  collapsed,
  onSeeList,
}: {
  trip: Trip
  collapsed: boolean
  onSeeList: () => void
}) {
  const setSearch = useSetSearch()
  const { along, route } = trip
  const line = route.data?.line
  if (!along || !line || !along.candidates.length) {
    return (
      <TripStatus
        trip={trip}
        onChooseStart={onSeeList}
        className="px-4 max-lg:min-h-36"
      />
    )
  }
  const top = along.candidates.slice(0, SHOWN)
  return (
    <>
      <RoadStrip
        stops={along.candidates.map((c) => ({
          distanceKm: c.alongKm,
          tier: along.tiers.get(c.station.id) ?? -1,
        }))}
        rangeKm={Math.max(1, line.lengthKm)}
        markKm={top[0].alongKm}
        startLabel={m.strip_start()}
        toDestination
        className="px-4 pt-1 pb-2"
      />
      <div className="flex flex-col">
        {top.map((stop, i) => (
          <TripStopRow
            key={stop.station.id}
            stop={stop}
            along={along}
            detours={trip.detours}
            onSelect={(id) => setSearch({ station: id })}
            className={cn('px-4', collapsed && i > 0 && 'max-lg:hidden')}
          />
        ))}
      </div>
      {along.candidates.length > SHOWN && (
        <Button
          variant="ghost"
          className={cn(
            'h-12 justify-start rounded-none border-t px-4 text-sm',
            collapsed && 'max-lg:hidden',
          )}
          onClick={onSeeList}
        >
          <IconList />
          {m.trip_see_list()}
        </Button>
      )}
    </>
  )
}
