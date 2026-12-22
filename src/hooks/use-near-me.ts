import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useStations } from '#/hooks/use-stations'
import { around } from '#/lib/geo'
import { nearKm } from '#/lib/pricing'
import { locateOnce } from '#/stores/location'
import { moveMap, setFound } from '#/stores/map'

/** Take the map to the user, and off whatever else it was about. */
export function useNearMe() {
  const { stations } = useStations()
  const { to } = useAppSearch()
  const setSearch = useSetSearch()
  return async () => {
    const fix = await locateOnce()
    if (!fix) return
    setFound({})
    // On a trip it only shows where they are on it.
    if (!to)
      void setSearch({ city: undefined, region: undefined, station: undefined })
    moveMap(around(fix, nearKm(stations, fix)))
  }
}
