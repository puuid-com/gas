import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  IconArrowRight,
  IconCurrentLocation,
  IconLoader2,
  IconRefresh,
} from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { RowSkeletons } from '#/components/stations/RowSkeletons'
import { StationRow } from '#/components/stations/StationRow'
import { Button } from '#/components/ui/button'
import { getCities, useStationFeed } from '#/hooks/use-stations'
import { distanceKm, formatDistance } from '#/lib/geo'
import { staleStationsQueryOptions } from '#/lib/history.query'
import { GEO_MESSAGES, inTown, tankSaving } from '#/lib/i18n'
import { placeSearch } from '#/lib/map-search'
import { cheapestOf, medianGap, nearKm } from '#/lib/pricing'
import { cn } from '#/lib/utils'
import { locationStore } from '#/stores/location'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { LngLat } from '#/lib/geo'
import type { Candidate } from '#/lib/pricing'
import type { Fuel, Station } from '#/lib/stations'
import type { Today } from '#/lib/today'

/** Wider screens have room for more beside the charts. */
const SHOWN = { phone: 4, wide: 8 }

/** Under this, it isn't a saving anyone would drive for. */
const WORTH_CENTS = 0.5

/** The cheapest stations around, live, each one tap from its directions. */
export function NearMe({
  fuel,
  place,
  nearMe,
  onNearMe,
}: {
  fuel: Fuel
  place?: Today['place']
  /** Around where they are, rather than in a place they picked. */
  nearMe: boolean
  onNearMe: () => void
}) {
  const fix = useSelector(locationStore, (s) => s.fix)
  const origin = nearMe ? fix : null
  return (
    <section className="flex min-w-0 flex-col rounded-3xl bg-card p-2 shadow-card sm:px-3">
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 px-3 pt-2">
        <h2 className="min-w-0 flex-[1_1_55%] text-xl leading-tight font-bold tracking-tight text-balance wrap-anywhere sm:text-[1.375rem]">
          {origin
            ? m.near_here()
            : place?.city
              ? m.near_town({ town: inTown(place.name) })
              : m.near_cheapest()}
        </h2>
        {!origin && <Locate onNearMe={onNearMe} />}
      </div>
      {!fix && <LocationProblem />}
      <Cheapest fuel={fuel} place={place} origin={origin} />
      <Button
        asChild
        variant="ghost"
        className="mt-1 h-12 justify-between rounded-lg border-0 px-3"
      >
        <Link
          to="/map"
          search={{ fuel, ...(origin ? {} : placeSearch(place)) }}
        >
          {m.near_all()}
          <IconArrowRight aria-hidden />
        </Link>
      </Button>
    </section>
  )
}

function Locate({ onNearMe }: { onNearMe: () => void }) {
  const locating = useSelector(locationStore, (s) => s.status === 'locating')
  return (
    <Button
      variant="secondary"
      size="sm"
      className="h-10 px-3"
      disabled={locating}
      onClick={onNearMe}
    >
      {locating ? (
        <IconLoader2 data-icon="inline-start" className="animate-spin" />
      ) : (
        <IconCurrentLocation data-icon="inline-start" />
      )}
      {m.near_locate()}
    </Button>
  )
}

/** Why the list isn't about here, when it was asked to be. */
function LocationProblem() {
  const problem = useSelector(locationStore, (s) => GEO_MESSAGES[s.status])
  if (!problem) return null
  return (
    <p role="status" className="px-3 pt-1 text-sm text-muted-foreground">
      {problem()}
    </p>
  )
}

function Cheapest({
  fuel,
  place,
  origin,
}: {
  fuel: Fuel
  place?: Today['place']
  origin: LngLat | null
}) {
  const feed = useStationFeed()
  const stale = useQuery(staleStationsQueryOptions)
  if (!feed.data && feed.isError)
    return (
      <div className="flex flex-col items-start gap-3 px-3 py-6">
        <p>{m.error_loading()}</p>
        <Button variant="secondary" onClick={() => void feed.refetch()}>
          <IconRefresh data-icon="inline-start" />
          {m.retry()}
        </Button>
      </div>
    )
  if (!feed.data || stale.isPending)
    return (
      <div className="mt-1">
        <RowSkeletons count={SHOWN.phone} />
      </div>
    )

  // A low price nobody updated in a week isn't a deal.
  const current = feed.data.stations.filter(
    (s) => !(s.id in (stale.data?.changedAt ?? {})),
  )
  const { candidates, range } = cheapestOf(
    origin ? stationsNear(current, origin) : stationsIn(current, place),
    fuel,
    { origin },
  )
  if (!candidates.length)
    return <p className="px-3 py-6 text-muted-foreground">{m.list_none()}</p>
  return <Picks candidates={candidates} median={range?.median} fuel={fuel} />
}

/** As far as it takes to have a few to choose from. */
function stationsNear(stations: ReadonlyArray<Station>, origin: LngLat) {
  const reach = nearKm(stations, origin)
  return stations.filter((s) => distanceKm(origin, s) <= reach)
}

/** The town or region the front page is about, or everywhere. */
function stationsIn(stations: ReadonlyArray<Station>, place?: Today['place']) {
  if (place?.city) return getCities(stations).get(place.city)?.stations ?? []
  return place?.region
    ? stations.filter((s) => s.region === place.region)
    : stations
}

function Picks({
  candidates,
  median,
  fuel,
}: {
  candidates: ReadonlyArray<Candidate>
  median?: number
  fuel: Fuel
}) {
  return (
    <ol className="mt-3 grid">
      {candidates.slice(0, SHOWN.wide).map((candidate, i) => {
        const { station, price, distanceKm: away } = candidate
        const saving = i || median == null ? 0 : medianGap(median, price)
        return (
          <li
            key={station.id}
            className={cn(i >= SHOWN.phone && 'max-lg:hidden')}
          >
            <StationRow
              station={station}
              price={price}
              best={i === 0}
              away={away == null ? null : formatDistance(away, getLocale())}
              note={
                saving >= WORTH_CENTS
                  ? m.near_saves({ amount: tankSaving(saving) })
                  : null
              }
              search={{ station: station.id, fuel }}
            />
          </li>
        )
      })}
    </ol>
  )
}
