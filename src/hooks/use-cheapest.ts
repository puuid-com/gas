import { useQuery } from '@tanstack/react-query'
import { useSelector } from '@tanstack/react-store'
import { getCities, useStationFeed } from '#/hooks/use-stations'
import { distanceKm } from '#/lib/geo'
import { staleStationsQueryOptions } from '#/lib/history.query'
import { cheapestOf, nearKm } from '#/lib/pricing'
import { locationStore } from '#/stores/location'
import type { LngLat } from '#/lib/geo'
import type { Fuel, Station } from '#/lib/stations'
import type { Today } from '#/lib/today'

/** What the front page is about. */
export interface About {
  fuel: Fuel
  place?: Today['place']
  /** Around where they are, rather than in a place they picked. */
  nearMe: boolean
}

/** How many it shows. Wider screens have room for more beside the charts. */
export const SHOWN = { phone: 4, wide: 8 }

/** The cheapest stations around, live. Undefined until the prices arrive. */
export function useCheapest({ fuel, place, nearMe }: About) {
  const { data } = useStationFeed()
  const stale = useQuery(staleStationsQueryOptions)
  const fix = useSelector(locationStore, (s) => s.fix)
  if (!data || stale.isPending) return undefined
  const origin = nearMe ? fix : null
  // A low price nobody updated in a week isn't a deal.
  const current = data.stations.filter(
    (s) => !(s.id in (stale.data?.changedAt ?? {})),
  )
  return cheapestOf(
    origin ? stationsNear(current, origin) : stationsIn(current, place),
    fuel,
    { origin },
  )
}

/** As far as it takes to have a few to choose from. */
function stationsNear(stations: ReadonlyArray<Station>, origin: LngLat) {
  const reach = nearKm(stations, origin)
  return stations.filter((s) => distanceKm(origin, s) <= reach)
}

/** The town or region the front page is about, or everywhere. */
export function stationsIn(
  stations: ReadonlyArray<Station>,
  place?: Today['place'],
) {
  if (place?.city) return getCities(stations).get(place.city)?.stations ?? []
  return place?.region
    ? stations.filter((s) => s.region === place.region)
    : stations
}
