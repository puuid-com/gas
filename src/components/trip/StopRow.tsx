import { stopPlace } from './words'
import { StationRow } from '#/components/stations/StationRow'
import { useAppSearch } from '#/hooks/use-app-search'
import type { Trip } from '#/hooks/use-trip'
import type { RouteCandidate } from '#/lib/pricing'

/** A station along the way. */
export function StopRow({
  stop,
  trip,
  best,
}: {
  stop: RouteCandidate
  trip: Trip
  best: boolean
}) {
  const search = useAppSearch()
  const { station } = stop
  const [km, off] = stopPlace(stop, trip.detours)
  return (
    <StationRow
      station={station}
      price={stop.price}
      median={trip.along?.range?.median}
      best={best}
      town={station.city}
      away={km}
      detail={off}
      then={trip.destination ?? undefined}
      search={{ ...search, station: station.id, view: 'map' }}
      replace={search.station != null}
    />
  )
}
