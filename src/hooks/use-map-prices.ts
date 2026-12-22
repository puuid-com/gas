import { useSelector } from '@tanstack/react-store'
import { useDriveAhead } from '#/hooks/use-drive'
import { useTrip } from '#/hooks/use-trip'
import { useAppSearch } from '#/hooks/use-app-search'
import { useStaleStations } from '#/hooks/use-stale'
import {
  useMapPlace,
  useShownStations,
  useStations,
} from '#/hooks/use-stations'
import { inBounds } from '#/lib/geo'
import { cheapestOf } from '#/lib/pricing'
import { mapStore } from '#/stores/map'
import { locationStore } from '#/stores/location'
import type { Nearby } from '#/lib/pricing'

/** Keep the map's sign, the list and the cards on the same comparison set. */
export function useMapPrices() {
  const { station, fuel } = useAppSearch()
  const { byId } = useStations()
  const driving = useSelector(locationStore, (s) => s.driving)
  const trip = useTrip()
  const drive = useDriveAhead(trip)
  const nearby = useNearby(!driving && !trip.active)
  const pick = drive?.decision?.pick.station ?? null
  const best = driving
    ? pick
    : (trip.along?.candidates[0]?.station ?? nearby?.candidates[0]?.station)
  const selected = station ? byId.get(station) : undefined
  const lead = selected ?? best
  const price = lead?.prices[fuel]
  const sign = lead && price != null ? { station: lead, price } : null
  return { trip, driving, drive, nearby, pick, sign }
}

export type MapPrices = ReturnType<typeof useMapPrices>

/** The stations of the place that was picked, else the ones in view. */
function useNearby(enabled: boolean): Nearby | null {
  const shown = useShownStations()
  const place = useMapPlace()
  const { fuel } = useAppSearch()
  const stale = useStaleStations()
  const bounds = useSelector(mapStore, (s) => s.bounds)
  const pinned = useSelector(mapStore, (s) => s.place)
  const fix = useSelector(locationStore, (s) => s.fix)
  if (!enabled) return null
  const pool =
    place?.stations ?? (bounds && shown.filter((s) => inBounds(s, bounds)))
  return pool && cheapestOf(pool, fuel, { origin: pinned ?? fix, stale })
}
