import { IconRouteAltLeft } from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { PumpPrice } from '#/components/PumpPrice'
import { StaleTag } from '#/components/StaleMark'
import { GoButton } from '#/components/stations/GoButton'
import { RowSkeletons } from '#/components/stations/RowSkeletons'
import { StationRow } from '#/components/stations/StationRow'
import { RoadStrip } from '#/components/trip/RoadStrip'
import { Button } from '#/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { useAppSearch, useOpenStation } from '#/hooks/use-app-search'
import { useStaleDays } from '#/hooks/use-stale'
import { useTripActions, useTripProgress } from '#/hooks/use-trip'
import { formatDistance } from '#/lib/geo'
import {
  GEO_MESSAGES,
  cents,
  stationTitle,
  tankSaving,
  townAndStreet,
} from '#/lib/i18n'
import {
  AHEAD_RANGES_KM,
  locationStore,
  setAheadRange,
  setTripRange,
} from '#/stores/location'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { DriveView } from '#/hooks/use-drive'
import type { Trip } from '#/hooks/use-trip'
import type { RatedStop } from '#/lib/pricing'
import type { AheadRangeKm } from '#/stores/location'

/** Rows in the list; the road beyond them is still on the strip. */
const LISTED = 30

/** On the road: stop now or keep going, and the way to whichever it is. */
export function DriveCard({
  view,
  trip,
  open,
}: {
  view: DriveView | null
  trip: Trip
  /** Everything ahead, rather than just what to do. */
  open: boolean
}) {
  const { offRoute } = useTripProgress(trip)
  const { rerouteFromHere } = useTripActions()
  const error = useSelector(locationStore, (s) => GEO_MESSAGES[s.status])
  const decision = view?.decision
  const then = view?.onRoute ? (trip.destination ?? undefined) : undefined

  return (
    <section className="grid gap-4 px-5 pt-1 pb-5 mounted:gap-3 mounted:pt-4 lg:pt-5">
      <Verdict view={view} error={error} />
      {trip.active && offRoute && (
        <div className="flex items-center gap-3">
          <p className="min-w-0 flex-1 text-muted-foreground">
            {m.off_route_notice()}
          </p>
          <Button variant="secondary" size="lg" onClick={rerouteFromHere}>
            <IconRouteAltLeft data-icon="inline-start" />
            {m.reroute()}
          </Button>
        </div>
      )}
      {!view && !error && (
        <div className="-mx-3">
          <RowSkeletons count={2} />
        </div>
      )}
      {view && decision && (
        <>
          <Recommended stop={decision.pick} />
          <GoButton to={decision.pick.station} then={then} className="h-16" />
        </>
      )}
      {/* With nothing in range, looking further is the way out. */}
      {view && (open || !decision) && (
        <>
          {decision && (
            <RoadStrip
              stops={view.stops}
              rangeKm={view.rangeKm}
              markKm={decision.pick.distanceKm}
              startLabel={m.ahead_here()}
              toDestination={view.toDestination}
            />
          )}
          <RangeToggle view={view} />
          <ol className="-mx-3">
            {view.stops.slice(0, LISTED).map((stop) => (
              <li key={stop.station.id}>
                <AheadRow
                  stop={stop}
                  median={view.median}
                  best={stop === decision?.pick}
                  then={then}
                />
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  )
}

function verdictOf(view: DriveView) {
  const { decision, headingKnown } = view
  if (!decision) return null
  const locale = getLocale()
  const range = formatDistance(view.rangeKm, locale)

  if (decision.verdict === 'go') {
    return {
      title: headingKnown ? m.drive_go() : m.drive_near_go(),
      detail: m.drive_go_sub({
        amount: cents(decision.saving),
        tank: tankSaving(decision.saving),
      }),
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
            amount: cents(next.price - other.price),
            distance: formatDistance(other.distanceKm, locale),
          })
        : view.toDestination
          ? m.drive_fill_trip()
          : m.drive_fill_sub({ distance: range }),
  }
}

/** The answer, read at a glance and announced when it changes. */
function Verdict({
  view,
  error,
}: {
  view: DriveView | null
  error?: () => string
}) {
  const verdict = view && verdictOf(view)
  const waiting = error ? error() : m.drive_locating()
  const nothing =
    view &&
    (view.toDestination
      ? m.ahead_none_trip()
      : m.ahead_none({
          distance: formatDistance(view.rangeKm, getLocale()),
        }))
  return (
    <div aria-live="polite">
      <h2 className="text-2xl leading-tight font-bold tracking-tight text-balance">
        {verdict?.title ?? nothing ?? waiting}
      </h2>
      {verdict && (
        <p className="mt-1 text-base text-muted-foreground">{verdict.detail}</p>
      )}
    </div>
  )
}

/** Where to stop, big enough to read from a phone mount. */
function Recommended({ stop }: { stop: RatedStop }) {
  const openStation = useOpenStation()
  const days = useStaleDays(stop.station.id)
  return (
    <button
      type="button"
      onClick={() => void openStation(stop.station.id)}
      className="-mx-2 flex min-w-0 items-center gap-4 rounded-2xl px-2 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="sr-only">{m.drive_recommended()}</span>
      <span className="grid gap-1">
        <PumpPrice price={stop.price} className="text-6xl mounted:text-5xl" />
        {days != null && <StaleTag days={days} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="figures block text-4xl leading-none font-bold tracking-tight mounted:text-3xl">
          {formatDistance(stop.distanceKm, getLocale())}
        </span>
        <span className="mt-1.5 block truncate text-lg font-semibold">
          {stationTitle(stop.station)}
        </span>
        <span className="block truncate text-muted-foreground">
          {townAndStreet(stop.station)}
        </span>
      </span>
    </button>
  )
}

function AheadRow({
  stop,
  ...row
}: {
  stop: RatedStop
} & Pick<React.ComponentProps<typeof StationRow>, 'median' | 'best' | 'then'>) {
  const search = useAppSearch()
  return (
    <StationRow
      station={stop.station}
      price={stop.price}
      away={formatDistance(stop.distanceKm, getLocale())}
      detail={stop.station.city || undefined}
      search={{ ...search, station: stop.station.id, view: 'map' }}
      replace={search.station != null}
      {...row}
    />
  )
}

/**
 * How far ahead to look. On a trip that is the whole drive, unless the tank
 * says otherwise and a shorter range is picked.
 */
function RangeToggle({ view }: { view: DriveView }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-base font-bold">{m.drive_list_title()}</h3>
      <ToggleGroup
        type="single"
        size="lg"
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
          <ToggleGroupItem key={km} value={String(km)} className="px-3 text-sm">
            {`${km} km`}
          </ToggleGroupItem>
        ))}
        {view.onRoute && (
          <ToggleGroupItem value="trip" className="px-3 text-sm">
            {m.range_trip()}
          </ToggleGroupItem>
        )}
      </ToggleGroup>
    </div>
  )
}
