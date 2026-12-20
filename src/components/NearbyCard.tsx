import { useSelector } from '@tanstack/react-store'
import { DriveButton } from '#/components/DriveButton'
import { PriceSign } from '#/components/PumpPrice'
import { MapLegend } from '#/components/MapLegend'
import { IconChevronRight } from '@tabler/icons-react'
import { Button } from '#/components/ui/button'
import { Skeleton } from '#/components/ui/skeleton'
import { RegionStar } from '#/components/TierMark'
import { StaleTag, useStaleDays } from '#/components/StaleMark'
import { formatDistance } from '#/lib/geo'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useFuelStats } from '#/hooks/use-stations'
import { formatPrice } from '#/lib/format'
import { stationTitle, stationsCount } from '#/lib/i18n'
import { cn } from '#/lib/utils'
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

export function NearbyCard({
  city,
  result,
  collapsed = false,
}: {
  city: City | null
  result: Nearby | null
  collapsed?: boolean
}) {
  const setSearch = useSetSearch()
  const fix = useSelector(locationStore, (s) => s.fix)
  const radiusKm = useSelector(locationStore, (s) => s.radiusKm)
  const top = result?.candidates.slice(0, SHOWN) ?? []

  return (
    <section className="flex flex-col px-4 pb-4 lg:px-5 lg:pt-3 lg:pb-0">
      <NearbyHeading city={city} result={result} collapsed={collapsed} />
      {/* Reserving the results' space keeps a pin at the viewport edge from
          appearing and disappearing as the map resizes. */}
      <div
        className={cn(
          'grid min-h-30 content-start divide-y lg:my-3 lg:min-h-33 lg:grid-flow-col lg:auto-cols-fr lg:divide-x lg:divide-y-0',
          !collapsed && !city && !fix && 'max-lg:min-h-90',
        )}
      >
        {!result &&
          Array.from({ length: SHOWN }, (_, i) => (
            <div
              key={i}
              className={cn(
                'flex h-30 items-center gap-3 lg:h-33 lg:flex-col-reverse lg:items-start lg:justify-center lg:px-4 lg:first:pl-0',
                collapsed && i > 0 && 'max-lg:hidden',
              )}
            >
              <Skeleton className="h-19 w-30 lg:h-14 lg:w-22" />
              <div className="grid flex-1 gap-2 lg:w-full lg:flex-none">
                <Skeleton className="h-4 w-3/5" />
                <Skeleton className="h-3 w-4/5" />
              </div>
            </div>
          ))}
        {top.map((candidate, i) => (
          <Pick
            key={candidate.station.id}
            candidate={candidate}
            median={result?.localMedian}
            showCity={!city}
            onSelect={() => setSearch({ station: candidate.station.id })}
            className={cn(collapsed && i > 0 && 'max-lg:hidden')}
          />
        ))}
        {result && top.length === 0 && (
          <p className="py-4 text-sm text-muted-foreground">
            {fix && !city
              ? m.no_nearby({ radius: `${radiusKm} km` })
              : m.no_results()}
          </p>
        )}
      </div>
      <div className="grid lg:hidden">
        <DriveButton />
      </div>
      <MapLegend
        className={cn(
          'mt-3 border-t pt-3 lg:mt-0 lg:justify-center lg:py-2.5 lg:[&>span:last-child]:ml-4',
          collapsed && 'max-lg:hidden',
        )}
      />
    </section>
  )
}

function NearbyHeading({
  city,
  result,
  collapsed,
}: {
  city: City | null
  result: Nearby | null
  collapsed: boolean
}) {
  const located = useSelector(locationStore, (s) => s.fix != null)
  const radiusKm = useSelector(locationStore, (s) => s.radiusKm)
  const byRadius = located && !city
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 lg:flex-nowrap">
      <h2 className="min-w-0 truncate text-base font-semibold tracking-tight lg:text-lg">
        {cardTitle(city, located)}
      </h2>
      {result && (
        <p
          className={cn(
            'shrink-0 text-sm text-muted-foreground tabular-nums lg:text-xs',
            collapsed && 'max-lg:hidden',
            byRadius && 'lg:max-xl:sr-only',
          )}
        >
          {stationsCount(result.considered)}
          {result.localMedian != null && (
            <>
              {' '}
              · {m.median_short()}{' '}
              {formatPrice(result.localMedian, getLocale())} ¢/L
            </>
          )}
        </p>
      )}
      {byRadius && <RadiusToggle radiusKm={radiusKm} collapsed={collapsed} />}
      <div className="ml-auto hidden shrink-0 lg:block">
        <DriveButton />
      </div>
    </div>
  )
}

function Pick({
  candidate,
  median,
  showCity,
  onSelect,
  className,
}: {
  candidate: Nearby['candidates'][number]
  median?: number | null
  showCity: boolean
  onSelect: () => void
  className?: string
}) {
  const { station, price, distanceKm } = candidate
  const { fuel } = useAppSearch()
  const star = useFuelStats(fuel).ranks.get(station.id)?.regionCheapest
  const stale = useStaleDays(station.id)
  const locale = getLocale()
  const street = station.city
    ? station.address.slice(0, station.address.lastIndexOf(','))
    : station.address
  return (
    <Button
      variant="ghost"
      onClick={onSelect}
      className={cn(
        'flex h-auto min-h-30 min-w-0 justify-start gap-3 px-0 py-3 text-left lg:min-h-33 lg:flex-col lg:items-stretch lg:gap-2 lg:px-4 lg:py-1 lg:first:pl-0 lg:last:pr-0',
        className,
      )}
    >
      <PriceSign
        price={price}
        median={median}
        stale={stale != null}
        className="text-[clamp(2.625rem,13.5vw,3.5rem)] lg:order-last lg:self-start lg:text-4xl"
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-lg font-semibold tracking-tight lg:text-base">
          <span className="truncate">{stationTitle(station)}</span>
          {star && <RegionStar />}
          {distanceKm != null && (
            <span className="ml-auto hidden text-sm font-medium tabular-nums lg:inline">
              {formatDistance(distanceKm, locale)}
            </span>
          )}
        </span>
        <span className="block truncate text-sm font-normal text-muted-foreground lg:text-[13px]">
          {showCity && station.city && <>{station.city} · </>}
          {street}
        </span>
        {distanceKm != null && (
          <span className="text-base font-semibold tabular-nums lg:hidden">
            {formatDistance(distanceKm, locale)}
          </span>
        )}
        {stale != null && <StaleTag className="block" days={stale} />}
      </span>
      <IconChevronRight
        aria-hidden
        className="size-5 text-muted-foreground lg:hidden"
      />
    </Button>
  )
}

function RadiusToggle({
  radiusKm,
  collapsed,
}: {
  radiusKm: RadiusKm
  collapsed: boolean
}) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      variant="outline"
      spacing={0}
      className={cn('shrink-0', collapsed && 'max-lg:hidden')}
      value={String(radiusKm)}
      onValueChange={(value) => value && setRadius(Number(value) as RadiusKm)}
      aria-label={m.radius_label()}
    >
      {RADII_KM.map((km) => (
        <ToggleGroupItem
          key={km}
          value={String(km)}
          className="h-11 px-2 text-sm tabular-nums lg:h-8 lg:text-xs data-[state=on]:bg-foreground data-[state=on]:text-background"
        >
          {km} km
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
