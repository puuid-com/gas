import { useSelector } from '@tanstack/react-store'
import { useDriveAhead } from '#/hooks/use-drive'
import { useTrip } from '#/hooks/use-trip'
import { useAppSearch } from '#/hooks/use-app-search'
import { useCity, useStations } from '#/hooks/use-stations'
import { cheapestInBounds, cheapestNear } from '#/lib/pricing'
import { mapStore } from '#/stores/map'
import { locationStore } from '#/stores/location'
import type { Nearby } from '#/lib/pricing'

/** Keep the map label, station detail and cards on the same comparison set. */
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
  const median = driving
    ? drive?.median
    : (trip.along?.median ?? nearby?.localMedian)
  const price = lead?.prices[fuel]
  const sign = lead && price != null ? { station: lead, price, median } : null
  return { trip, drive, nearby, pick, sign, median }
}

export type MapPrices = ReturnType<typeof useMapPrices>

/** The chosen city's stations, else those around the user or on the map. */
function useNearby(enabled: boolean): Nearby | null {
  const city = useCity()
  const { stations } = useStations()
  const { fuel, region } = useAppSearch()
  const bounds = useSelector(mapStore, (s) => s.bounds)
  const fix = useSelector(locationStore, (s) => s.fix)
  const radiusKm = useSelector(locationStore, (s) => s.radiusKm)

  if (!enabled) return null
  // A city is compared whole, wherever the user or the map is.
  if (city)
    return fix
      ? cheapestNear(city.stations, fuel, fix, Infinity)
      : cheapestInBounds(city.stations, fuel, city.bounds, null)
  const pool = region ? stations.filter((s) => s.region === region) : stations
  if (fix) return cheapestNear(pool, fuel, fix, radiusKm)
  return bounds && cheapestInBounds(pool, fuel, bounds, null)
}
