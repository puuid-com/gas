import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { useSelector } from '@tanstack/react-store'
import { useAppSearch } from '#/hooks/use-app-search'
import { useStaleStations } from '#/hooks/use-stale'
import { groupCities } from '#/lib/cities'
import { boundsOf, middleOf } from '#/lib/geo'
import { matchStations } from '#/lib/station-search'
import { isCostco } from '#/lib/stations'
import { stationsQueryOptions } from '#/lib/stations.query'
import { computeFuelStats } from '#/lib/pricing'
import { mapStore } from '#/stores/map'
import { prefsStore } from '#/stores/prefs'
import type { City } from '#/lib/cities'
import type { Bounds, LngLat } from '#/lib/geo'
import type { FuelStats, StaleIds } from '#/lib/pricing'
import type { Fuel, Station, StationsData } from '#/lib/stations'

interface IndexedStations extends StationsData {
  byId: Map<string, Station>
}

function indexStations(data: StationsData): IndexedStations {
  return { ...data, byId: new Map(data.stations.map((s) => [s.id, s])) }
}

function indexPublicStations(data: StationsData): IndexedStations {
  return indexStations({
    ...data,
    stations: data.stations.filter((s) => !isCostco(s.brand ?? s.name)),
  })
}

function useFeedOptions() {
  const costco = useSelector(prefsStore, (s) => s.costco)
  return {
    ...stationsQueryOptions,
    // Stable functions, so the selection is only recomputed with the data.
    select: costco ? indexStations : indexPublicStations,
  }
}

/** Every station the user can fill up at, per their preferences. */
export const useStations = () => useSuspenseQuery(useFeedOptions()).data

/** The same, for pages that are readable before the live prices arrive. */
export const useStationFeed = () => useQuery(useFeedOptions())

// Shared by the map and the regions: computed once.
let latest: {
  stations: ReadonlyArray<Station>
  stale: StaleIds
  stats: FuelStats
} | null = null

function fuelStats(
  stations: ReadonlyArray<Station>,
  stale: StaleIds,
  fuel: Fuel,
) {
  if (
    latest?.stations !== stations ||
    latest.stale !== stale ||
    latest.stats.fuel !== fuel
  ) {
    const current = stations.filter((s) => !(s.id in stale))
    latest = { stations, stale, stats: computeFuelStats(current, fuel) }
  }
  return latest.stats
}

/** The price of gas in each region, by the ones that are up to date. */
export function useFuelStats() {
  const { fuel } = useAppSearch()
  const { stations } = useStations()
  return fuelStats(stations, useStaleStations(), fuel)
}

const citiesCache = new WeakMap<ReadonlyArray<Station>, Map<string, City>>()

/** Every city with a station, by id. */
export function getCities(stations: ReadonlyArray<Station>) {
  let cities = citiesCache.get(stations)
  if (!cities) citiesCache.set(stations, (cities = groupCities(stations)))
  return cities
}

/**
 * Where a station, a town, a region or all of Quebec is, by its stations.
 * Undefined until the live prices arrive, null when none of them is there.
 */
export function useMiddleOf({
  region,
  city,
  station,
}: {
  region?: string
  city?: string
  station?: string
}): LngLat | null | undefined {
  const { data, isPending } = useStationFeed()
  if (isPending) return undefined
  if (!data) return null
  if (station) return data.byId.get(station) ?? null
  if (city) return middleOf(getCities(data.stations).get(city)?.stations ?? [])
  return middleOf(data.stations.filter((s) => !region || s.region === region))
}

/** A town or a region, and what the map shows of it. */
export interface MapPlace {
  id: string
  name: string
  kind: 'town' | 'region'
  stations: ReadonlyArray<Station>
  bounds: Bounds
}

/**
 * The town or region the map was asked for, until it is moved somewhere else.
 * A trip crosses towns, so it takes over; an outdated link names nothing.
 */
export function useMapPlace(): MapPlace | null {
  const { stations } = useStations()
  const { city, region, to } = useAppSearch()
  if (to) return null
  const town = city ? getCities(stations).get(city) : undefined
  if (town) return { ...town, kind: 'town' }
  if (!region) return null
  const own = stations.filter((s) => s.region === region)
  const bounds = boundsOf(own)
  return (
    bounds && {
      id: region,
      name: region,
      kind: 'region',
      stations: own,
      bounds,
    }
  )
}

/** The stations on the map: all of them, or the ones searched by name. */
export function useShownStations() {
  const { stations } = useStations()
  const { to } = useAppSearch()
  const words = useSelector(mapStore, (s) => s.words)
  return words && !to ? matchStations(stations, words) : stations
}
