import { useSelector } from '@tanstack/react-store'
import { GEO_MESSAGES } from '#/hooks/use-geo-error-toasts'
import { IconChevronRight, IconRouteAltLeft, IconX } from '@tabler/icons-react'
import { DirectionsButton } from '#/components/DirectionsButton'
import { RoadStrip } from '#/components/RoadStrip'
import { StationRow } from '#/components/StationRow'
import { StaleTag, useStaleDays } from '#/components/StaleMark'
import { Button } from '#/components/ui/button'
import { Skeleton } from '#/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { useSetSearch } from '#/hooks/use-app-search'
import { useDriveAhead } from '#/hooks/use-drive'
import { useTrip, useTripActions, useTripProgress } from '#/hooks/use-trip'
import { formatCents, formatDollars, formatPrice } from '#/lib/format'
import { formatDistance } from '#/lib/geo'
import { stationTitle } from '#/lib/i18n'
import { cn } from '#/lib/utils'
import {
  AHEAD_RANGES_KM,
  locationStore,
  setAheadRange,
  setTripRange,
  stopDriving,
} from '#/stores/location'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { DriveView } from '#/hooks/use-drive'
import type { RatedStop } from '#/lib/pricing'
import type { AheadRangeKm } from '#/stores/location'

/** Litres in a typical fill-up, to turn cents per litre into dollars. */
const TANK_L = 50
/** Rows in the list; the road beyond them is still on the strip. */
const LISTED = 30

/** Keep the recommendation and directions in view. Put comparisons below. */
export function DriveCard({ collapsed = false }: { collapsed?: boolean }) {
  const trip = useTrip()
  const view = useDriveAhead(trip)
  const { offRoute } = useTripProgress(trip)
  const { rerouteFromHere } = useTripActions()
  const setSearch = useSetSearch()
  const select = (id: string) => setSearch({ station: id })

  const decision = view?.decision
  const error = useSelector(locationStore, (s) => GEO_MESSAGES[s.status])

  return (
    <section className="flex flex-col gap-3 pb-4 mounted:gap-2 mounted:pb-2">
      <DriveHeading view={view} error={error} />
      {trip.active && offRoute && (
        <div className="flex items-center gap-2 px-4">
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">
            {m.off_route_notice()}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="h-11"
            onClick={rerouteFromHere}
          >
            <IconRouteAltLeft />
            {m.reroute()}
          </Button>
        </div>
      )}

      {!view && !error && (
        <div className="px-4" aria-hidden>
          <Skeleton className="h-28" />
        </div>
      )}

      {view && decision && (
        <>
          <RecommendedStop stop={decision.pick} onSelect={select} />
          <div className="px-4">
            <DirectionsButton
              to={decision.pick.station}
              then={view.onRoute ? (trip.destination ?? undefined) : undefined}
              size="lg"
            />
          </div>
          <DriveComparison view={view} collapsed={collapsed} select={select} />
        </>
      )}

      {view && (
        <div
          className={cn(
            'flex flex-col border-t',
            // With nothing in range the toggle is the way out: keep it in reach.
            collapsed && decision && 'max-lg:hidden',
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3 pb-1">
            <h3 className="text-sm font-medium">{m.drive_list_title()}</h3>
            <RangeToggle view={view} />
          </div>
          <div className="divide-y">
            {view.stops.slice(0, LISTED).map((stop) => (
              <StationRow
                key={stop.station.id}
                station={stop.station}
                price={stop.price}
                tier={stop.tier}
                star={stop === decision?.pick}
                distanceKm={stop.distanceKm}
                onSelect={select}
                className="px-4"
              />
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

function verdictText(view: DriveView) {
  const { decision, headingKnown } = view
  if (!decision) return null
  const locale = getLocale()
  const range = formatDistance(view.rangeKm, locale)

  if (decision.verdict === 'go') {
    const saved = m.drive_go_sub({
      amount: formatCents(decision.saving, locale),
    })
    const tank = m.drive_tank({
      amount: formatDollars((decision.saving * TANK_L) / 100, locale),
      litres: TANK_L,
    })
    return {
      title: headingKnown ? m.drive_go() : m.drive_near_go(),
      detail: `${saved} · ${tank}`,
    }
  }

  const { next, other } = decision
  return {
    title: headingKnown ? m.drive_fill() : m.drive_near_fill(),
    detail: !other
      ? view.toDestination
        ? m.drive_fill_only_trip()
        : m.drive_fill_only({ distance: range })
      : other.price < next.price
        ? m.drive_fill_close({
            amount: formatCents(next.price - other.price, locale),
            distance: formatDistance(other.distanceKm, locale),
          })
        : view.toDestination
          ? m.drive_fill_trip()
          : m.drive_fill_sub({ distance: range }),
  }
}

function RecommendedStop({
  stop,
  onSelect,
}: {
  stop: RatedStop
  onSelect: (id: string) => void
}) {
  const days = useStaleDays(stop.station.id)
  const locale = getLocale()
  return (
    <Button
      variant="ghost"
      onClick={() => onSelect(stop.station.id)}
      className="h-auto w-full flex-col items-stretch gap-2 border-x-0 border-y border-border bg-muted/40 px-4 py-3 text-left mounted:gap-1 mounted:py-2"
    >
      <span className="sr-only">{m.drive_recommended()}</span>
      <span className="flex flex-wrap items-baseline justify-between gap-2 font-semibold tracking-tight tabular-nums">
        <span className="text-[clamp(1.75rem,8.5vw,2.25rem)] leading-none mounted:text-3xl">
          {formatDistance(stop.distanceKm, locale)}
        </span>
        <span
          className={cn(
            'text-[clamp(2rem,10.5vw,2.75rem)] leading-none mounted:text-4xl',
            days == null ? 'text-tier-0' : 'text-muted-foreground',
          )}
        >
          {formatPrice(stop.price, locale)}{' '}
          <span className="text-sm font-normal text-muted-foreground">¢/L</span>
        </span>
      </span>
      <span className="flex items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-lg font-semibold">
            {stationTitle(stop.station)}
          </span>
          <span className="block truncate text-sm font-normal text-muted-foreground">
            {stop.station.address}
          </span>
        </span>
        <IconChevronRight className="size-5 text-muted-foreground" />
      </span>
      {days != null && <StaleTag days={days} />}
    </Button>
  )
}

/**
 * How far ahead to look. On a trip that is the whole drive, unless the tank
 * says otherwise and a shorter range is picked.
 */
function RangeToggle({ view }: { view: DriveView }) {
  const item =
    'h-11 min-w-11 px-2.5 text-sm tabular-nums lg:h-9 lg:min-w-9 data-[state=on]:bg-foreground data-[state=on]:text-background'

  return (
    <div className="flex items-center gap-2">
      <ToggleGroup
        type="single"
        size="sm"
        variant="outline"
        spacing={0}
        value={String(view.range)}
        onValueChange={(next) => {
          if (!next) return
          if (!view.onRoute) setAheadRange(Number(next) as AheadRangeKm)
          else
            setTripRange(
              next === 'trip' ? 'trip' : (Number(next) as AheadRangeKm),
            )
        }}
        aria-label={m.drive_range_label()}
      >
        {AHEAD_RANGES_KM.map((km) => (
          <ToggleGroupItem key={km} value={String(km)} className={item}>
            {km}
          </ToggleGroupItem>
        ))}
        {view.onRoute && (
          <ToggleGroupItem value="trip" className={item}>
            {m.range_trip()}
          </ToggleGroupItem>
        )}
      </ToggleGroup>
      {!view.onRoute && (
        <span className="text-xs text-muted-foreground">km</span>
      )}
    </div>
  )
}

function DriveHeading({
  view,
  error,
}: {
  view: DriveView | null
  error?: () => string
}) {
  const verdict = view && verdictText(view)
  return (
    <div className="flex items-start gap-3 px-4 lg:pt-5">
      <div className="min-w-0 flex-1" aria-live="polite">
        {verdict ? (
          <>
            <h2 className="text-[clamp(1.25rem,6vw,1.625rem)] leading-tight font-semibold tracking-tight text-balance mounted:text-xl">
              {verdict.title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground tabular-nums">
              {verdict.detail}
            </p>
          </>
        ) : view ? (
          <h2 className="text-base leading-snug font-medium text-balance">
            {view.toDestination
              ? m.ahead_none_trip()
              : m.ahead_none({
                  distance: formatDistance(view.rangeKm, getLocale()),
                })}
          </h2>
        ) : (
          <h2 className="text-base leading-snug font-medium">
            {error ? error() : m.drive_locating()}
          </h2>
        )}
      </div>
      <Button
        variant="outline"
        size="icon"
        className="hidden size-12 shrink-0 lg:inline-flex"
        aria-label={m.drive_exit()}
        onClick={stopDriving}
      >
        <IconX className="size-6" />
      </Button>
    </div>
  )
}

function DriveComparison({
  view,
  collapsed,
  select,
}: {
  view: DriveView
  collapsed: boolean
  select: (id: string) => void
}) {
  const { decision } = view
  if (!decision) return null
  return (
    <div className={cn('flex flex-col gap-4', collapsed && 'max-lg:hidden')}>
      {decision.other && (
        <StationRow
          station={decision.other.station}
          price={decision.other.price}
          tier={decision.other.tier}
          distanceKm={decision.other.distanceKm}
          subtitle={
            decision.verdict === 'stop'
              ? m.drive_otherwise()
              : view.headingKnown
                ? m.drive_next()
                : m.drive_nearest()
          }
          onSelect={select}
        />
      )}
      <RoadStrip
        stops={view.stops}
        rangeKm={view.rangeKm}
        markKm={decision.pick.distanceKm}
        startLabel={m.ahead_here()}
        toDestination={view.toDestination}
        className="px-4"
      />
    </div>
  )
}
