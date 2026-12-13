import { useSelector } from '@tanstack/react-store'
import { DriveButton } from '#/components/DriveButton'
import { MapLegend } from '#/components/MapLegend'
import { StationRow } from '#/components/StationRow'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useCity, useFuelStats, useStations } from '#/hooks/use-stations'
import { formatPrice } from '#/lib/format'
import { cheapestInBounds, cheapestNear } from '#/lib/pricing'
import { stationsCount } from '#/lib/i18n'
import { cn } from '#/lib/utils'
import { mapStore } from '#/stores/map'
import { RADII_KM, locationStore, setRadius } from '#/stores/location'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { City } from '#/lib/cities'
import type { Nearby } from '#/lib/pricing'
import type { RadiusKm } from '#/stores/location'

const SHOWN = 3

function cardTitle(city: City | null, located: boolean) {
  if (city) return m.city_title({ city: city.name })
  return located ? m.nearby_title() : m.in_view_title()
}

/** The chosen city's stations, else those around the user or on the map. */
function useCheapest(city: City | null): Nearby | null {
  const { stations } = useStations()
  const { fuel, region } = useAppSearch()
  const bounds = useSelector(mapStore, (s) => s.bounds)
  const fix = useSelector(locationStore, (s) => s.fix)
  const radiusKm = useSelector(locationStore, (s) => s.radiusKm)

  // A city is compared whole, wherever the user or the map is.
  if (city)
    return fix
      ? cheapestNear(city.stations, fuel, fix, Infinity)
      : cheapestInBounds(city.stations, fuel, city.bounds, null)
  const pool = region ? stations.filter((s) => s.region === region) : stations
  if (fix) return cheapestNear(pool, fuel, fix, radiusKm)
  return bounds && cheapestInBounds(pool, fuel, bounds, null)
}

/**
 * `collapsed` (phones only) keeps the title and the single best pick so the
 * map stays in view; the desktop corner card always shows everything.
 */
export function NearbyCard({ collapsed = false }: { collapsed?: boolean }) {
  const { fuel } = useAppSearch()
  const city = useCity()
  const setSearch = useSetSearch()
  const stats = useFuelStats(fuel)
  const fix = useSelector(locationStore, (s) => s.fix)
  const radiusKm = useSelector(locationStore, (s) => s.radiusKm)
  const locale = getLocale()

  const result = useCheapest(city)
  const top = result?.candidates.slice(0, SHOWN) ?? []

  return (
    <section className="flex flex-col">
      <div className="flex items-center gap-2 px-4 pt-1 lg:pt-3">
        <h2 className="min-w-0 flex-1 truncate text-sm font-semibold tracking-tight">
          {cardTitle(city, fix != null)}
        </h2>
        <DriveButton />
      </div>

      <div
        className={cn(
          'flex min-h-8 items-center gap-3 px-4 pt-1.5 pb-1',
          collapsed && 'max-lg:hidden',
        )}
      >
        {fix && !city && (
          <ToggleGroup
            type="single"
            size="sm"
            variant="outline"
            spacing={0}
            value={String(radiusKm)}
            onValueChange={(value) =>
              value && setRadius(Number(value) as RadiusKm)
            }
            aria-label={m.radius_label()}
          >
            {RADII_KM.map((km) => (
              <ToggleGroupItem
                key={km}
                value={String(km)}
                className="h-7 px-2 tabular-nums"
              >
                {km} km
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        )}
        {result && (
          <p className="truncate text-xs text-muted-foreground tabular-nums">
            {stationsCount(result.considered)}
            {(fix || city) && result.localMedian != null && (
              <>
                {' '}
                · {m.median_short()} {formatPrice(result.localMedian, locale)}
              </>
            )}
          </p>
        )}
      </div>

      <div className="flex flex-col">
        {top.map((c, i) => (
          <StationRow
            key={c.station.id}
            station={c.station}
            price={c.price}
            tier={stats.ranks.get(c.station.id)?.tier ?? -1}
            star={stats.ranks.get(c.station.id)?.regionCheapest}
            distanceKm={c.distanceKm}
            onSelect={(id) => setSearch({ station: id })}
            className={cn('px-4', collapsed && i > 0 && 'max-lg:hidden')}
          />
        ))}
        {result && top.length === 0 && (
          <p className="px-4 py-3 text-xs text-muted-foreground">
            {fix && !city
              ? m.no_nearby({ radius: `${radiusKm} km` })
              : m.no_results()}
          </p>
        )}
      </div>

      <MapLegend
        className={cn('border-t px-4 py-2', collapsed && 'max-lg:hidden')}
      />
    </section>
  )
}
