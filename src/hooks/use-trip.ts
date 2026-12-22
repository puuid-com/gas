import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSelector } from '@tanstack/react-store'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useStaleStations } from '#/hooks/use-stale'
import { useStations } from '#/hooks/use-stations'
import { formatLatLng, locateOnRoute, parseLatLng } from '#/lib/geo'
import { cheapestAlongRoute, stationsAlongRoute } from '#/lib/pricing'
import { detoursQueryOptions, routeQueryOptions } from '#/lib/trip.query'
import { locateOnce, locationStore } from '#/stores/location'
import { rememberPlace } from '#/stores/places'
import { MAX_CORRIDOR_KM, setTripStart, tripStore } from '#/stores/trip'
import type { Place } from '#/lib/places'

/** One table request covers this many of the cheapest stations. */
const DETOUR_COUNT = 10

/**
 * The trip in the URL, its route, and the stations along it. A trip is on as
 * soon as it has a destination; without `from` it starts where the user was
 * when the trip was set. The map page reads it once and hands it down.
 */
export function useTrip() {
  const { stations } = useStations()
  const { fuel, to, from } = useAppSearch()
  const corridorKm = useSelector(tripStore, (s) => s.corridorKm)
  const start = useSelector(tripStore, (s) => s.start)

  const destination = parseLatLng(to)
  const origin = from ? parseLatLng(from) : start
  const route = useQuery(routeQueryOptions(origin, destination))
  const locating = useSelector(locationStore, (s) => s.status === 'locating')
  const line = route.data?.line ?? null
  const stale = useStaleStations()
  // The route is the slow part, so another fuel or distance doesn't redo it.
  const stops = line && stationsAlongRoute(stations, line, MAX_CORRIDOR_KM)
  const along = stops && cheapestAlongRoute(stops, fuel, corridorKm, stale)
  // Real detours for the cheapest few; the rest keep the straight-line offset.
  const detours = useQuery(
    detoursQueryOptions(
      origin,
      destination,
      along?.candidates.slice(0, DETOUR_COUNT).map((c) => c.station) ?? [],
    ),
  ).data

  return {
    active: destination != null,
    pending: destination != null && (origin ? route.isPending : locating),
    destination,
    origin,
    route,
    along,
    /** Extra driving minutes to stop there, by station id, when known. */
    detours,
    corridorKm,
  }
}

export type Trip = ReturnType<typeof useTrip>

/** Further than this from the route, drive mode stops trusting "ahead". */
const OFF_ROUTE_KM = 1

/**
 * Drive mode on a trip: how far along the route the user is, or that they've
 * left it. Both null when not driving or no route yet.
 */
export function useTripProgress(trip: Trip) {
  const driving = useSelector(locationStore, (s) => s.driving)
  const fix = useSelector(locationStore, (s) => s.fix)
  const line = trip.route.data?.line
  if (!driving || !fix || !line) return { travelledKm: null, offRoute: false }
  const pos = locateOnRoute(line, fix, OFF_ROUTE_KM)
  return { travelledKm: pos?.alongKm ?? null, offRoute: pos == null }
}

/**
 * A trip from "my location" opened from a link or a reload has no start yet;
 * take the first fix. Mount once, high in the tree.
 */
export function useTripStart() {
  const { to, from } = useAppSearch()
  const fix = useSelector(locationStore, (s) => s.fix)
  const start = useSelector(tripStore, (s) => s.start)
  const needsStart = to != null && from == null && start == null
  useEffect(() => {
    if (needsStart && fix) setTripStart(fix)
  }, [needsStart, fix])
}

/** Start from wherever the user is now, locating them if needed. */
async function startHere() {
  const fix = locationStore.state.fix ?? (await locateOnce())
  setTripStart(fix)
}

export function useTripActions() {
  const search = useAppSearch()
  const setSearch = useSetSearch()

  return {
    /** Picking a destination shows the route on the map and saves the address. */
    setDestination(place: Place) {
      rememberPlace(place)
      if (!search.from) void startHere()
      setSearch(
        {
          to: formatLatLng(place),
          toName: place.name,
          station: undefined,
          region: undefined,
          city: undefined,
          tab: 'trip',
          view: 'map',
        },
        { push: true },
      )
    },
    /** `null` starts from the user's location. */
    setOrigin(place: Place | null) {
      if (place) rememberPlace(place)
      else void startHere()
      setSearch({
        from: place ? formatLatLng(place) : undefined,
        fromName: place?.name,
      })
    },
    /** Drop the planned start and route from where the user is now. */
    rerouteFromHere() {
      setTripStart(locationStore.state.fix)
      setSearch({ from: undefined, fromName: undefined })
    },
    /** Back to planning: where to next? */
    clear() {
      setTripStart(null)
      setSearch({
        tab: 'trip',
        view: 'list',
        station: undefined,
        to: undefined,
        toName: undefined,
        from: undefined,
        fromName: undefined,
      })
    },
  }
}
