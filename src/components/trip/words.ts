import { formatDuration, formatNumber } from '#/lib/format'
import { formatDistance } from '#/lib/geo'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { Trip } from '#/hooks/use-trip'
import type { RouteStop } from '#/lib/pricing'

/** Closer than this reads as "on the route" rather than a distance off it. */
const ON_ROUTE_KM = 0.25

/** "Détour de 4 min" once known, "À 870 m du trajet" until then. */
function offRoute(stop: RouteStop, detours: Trip['detours']) {
  const minutes = detours?.get(stop.station.id)
  if (minutes != null)
    return minutes < 1
      ? m.on_route()
      : m.detour({ minutes: Math.round(minutes) })
  return stop.offsetKm < ON_ROUTE_KM
    ? m.on_route()
    : m.off_route({ distance: formatDistance(stop.offsetKm, getLocale()) })
}

/** How far down the road a stop is, and how far off it. */
export const stopPlace = (stop: RouteStop, detours: Trip['detours']) =>
  [
    m.along_km({ km: formatNumber(Math.round(stop.alongKm), getLocale()) }),
    offRoute(stop, detours),
  ] as const

/** "251 km · 3 h 25" */
export function routeSummary({ route }: Trip) {
  if (!route.data) return null
  const { distanceKm, durationMin } = route.data
  const locale = getLocale()
  return `${formatDistance(distanceKm, locale)} · ${formatDuration(durationMin, locale)}`
}
