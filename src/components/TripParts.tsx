import { IconRefresh } from '@tabler/icons-react'
import { StationRow } from '#/components/StationRow'
import { Button } from '#/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { formatDistance } from '#/lib/geo'
import { formatDuration, formatPrice } from '#/lib/format'
import { stationsCount } from '#/lib/i18n'
import { RouteError } from '#/lib/routing'
import { cn } from '#/lib/utils'
import { CORRIDORS_KM, setCorridor } from '#/stores/trip'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { Trip } from '#/hooks/use-trip'
import type { AlongRoute, RouteCandidate, RouteStop } from '#/lib/pricing'
import type { CorridorKm } from '#/stores/trip'

/** Closer than this reads as "on the route" rather than a distance off it. */
const ON_ROUTE_KM = 0.25

export function TripStopRow({
  stop,
  along,
  detours,
  onSelect,
  className,
}: {
  stop: RouteCandidate
  along: AlongRoute
  detours: Trip['detours']
  onSelect: (id: string) => void
  className?: string
}) {
  const { station } = stop
  const offset = offsetLabel(stop, detours)

  return (
    <StationRow
      station={station}
      price={stop.price}
      median={along.median}
      tier={along.tiers.get(station.id) ?? -1}
      star={along.cheapestIds.has(station.id)}
      subtitle={station.city ? `${station.city} · ${offset}` : offset}
      meta={alongKmLabel(stop.alongKm)}
      onSelect={onSelect}
      className={className}
    />
  )
}

/** "km 84" */
export function alongKmLabel(km: number) {
  return m.along_km({
    km: new Intl.NumberFormat(getLocale()).format(Math.round(km)),
  })
}

/**
 * "4 min detour" when the real detour is known, else "870 m off route";
 * "On route" when either is negligible.
 */
export function offsetLabel(stop: RouteStop, detours: Trip['detours']) {
  const minutes = detours?.get(stop.station.id)
  if (minutes != null) {
    return minutes < 1
      ? m.on_route()
      : m.detour({ minutes: Math.round(minutes) })
  }
  return stop.offsetKm < ON_ROUTE_KM
    ? m.on_route()
    : m.off_route({ distance: formatDistance(stop.offsetKm, getLocale()) })
}

export function CorridorToggle({ value }: { value: CorridorKm }) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      variant="outline"
      spacing={0}
      value={String(value)}
      onValueChange={(next) => next && setCorridor(Number(next) as CorridorKm)}
      aria-label={m.corridor_label()}
    >
      {CORRIDORS_KM.map((km) => (
        <ToggleGroupItem
          key={km}
          value={String(km)}
          className="h-11 px-2 text-sm tabular-nums lg:h-8 lg:text-xs"
        >
          {km} km
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

/** "251 km · 3 h 25" */
export function routeSummary(trip: Trip) {
  const route = trip.route.data
  if (!route) return null
  const locale = getLocale()
  return `${formatDistance(route.distanceKm, locale)} · ${formatDuration(route.durationMin, locale)}`
}

/** "18 stations · med. 185.9" */
export function corridorSummary(along: AlongRoute) {
  const locale = getLocale()
  const count = stationsCount(along.candidates.length)
  return along.median == null
    ? count
    : `${count} · ${m.median_short()} ${formatPrice(along.median, locale)}`
}

/** A missing start, failed route or empty corridor. */
export function TripStatus({
  trip,
  onChooseStart,
  className,
}: {
  trip: Trip
  onChooseStart: () => void
  className: string
}) {
  const { route, along } = trip

  if (!trip.origin) {
    return (
      <div className={cn('flex flex-col items-start gap-2 py-3', className)}>
        <p className="text-xs text-muted-foreground">{m.trip_need_start()}</p>
        <Button
          variant="outline"
          size="sm"
          className="h-11 lg:h-9"
          onClick={onChooseStart}
        >
          {m.trip_from_placeholder()}
        </Button>
      </div>
    )
  }

  if (route.isError) {
    const noRoute =
      route.error instanceof RouteError && route.error.reason === 'no_route'
    return (
      <div className={cn('flex flex-col items-start gap-2 py-3', className)}>
        <p className="text-xs text-muted-foreground">
          {noRoute ? m.trip_no_route() : m.trip_failed()}
        </p>
        {!noRoute && (
          <Button
            variant="outline"
            size="sm"
            className="h-11 lg:h-9"
            onClick={() => route.refetch()}
          >
            <IconRefresh />
            {m.retry()}
          </Button>
        )}
      </div>
    )
  }

  if (along && along.candidates.length === 0) {
    return (
      <p className={cn('py-3 text-xs text-muted-foreground', className)}>
        {m.trip_none({ corridor: `${trip.corridorKm} km` })}
      </p>
    )
  }

  return null
}
