import { useQuery } from '@tanstack/react-query'
import { IconChartHistogram, IconX } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useSelector } from '@tanstack/react-store'
import { PumpPrice } from '#/components/PumpPrice'
import { StaleNotice } from '#/components/StaleMark'
import { GoButton } from '#/components/stations/GoButton'
import { stopPlace } from '#/components/trip/words'
import { Button } from '#/components/ui/button'
import { Skeleton } from '#/components/ui/skeleton'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useNow } from '#/hooks/use-now'
import { useStaleStations } from '#/hooks/use-stale'
import { useStations } from '#/hooks/use-stations'
import { formatRelative } from '#/lib/format'
import { distanceKm, formatDistance } from '#/lib/geo'
import { isStale } from '#/lib/history'
import { stationQueryOptions } from '#/lib/history.query'
import {
  addressOf,
  cents,
  formatCount,
  fuelLabel,
  stationTitle,
  tankSaving,
} from '#/lib/i18n'
import { compareAround, medianGap } from '#/lib/pricing'
import { FUELS } from '#/lib/stations'
import { cn } from '#/lib/utils'
import { setScope } from '#/stores/scope'
import { locationStore } from '#/stores/location'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { Trip } from '#/hooks/use-trip'
import type { Station } from '#/lib/stations'

/** One station: its prices, whether they're any good, and the way there. */
export function StationDetail({
  station,
  trip,
}: {
  station: Station
  trip: Trip
}) {
  const { fuel } = useAppSearch()
  const setSearch = useSetSearch()
  const fix = useSelector(locationStore, (s) => s.fix)
  // Its place on the trip, when it's along the way.
  const stop = trip.along?.candidates.find((c) => c.station.id === station.id)
  const title = stationTitle(station)
  return (
    <section aria-label={title} className="grid gap-4 px-5 pt-2 pb-5 lg:pt-5">
      <header className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl leading-tight font-bold tracking-tight break-words">
            {title}
          </h2>
          <p className="mt-1 text-[15px] text-muted-foreground">
            {stop ? (
              <span className="font-medium text-foreground">
                {stopPlace(stop, trip.detours).join(' · ')} ·{' '}
              </span>
            ) : (
              fix && (
                <span className="font-medium text-foreground">
                  {formatDistance(distanceKm(fix, station), getLocale())} ·{' '}
                </span>
              )
            )}
            {addressOf(station)}
          </p>
        </div>
        <Button
          variant="secondary"
          size="icon"
          // Wider screens have a way back to the list instead.
          className="lg:hidden"
          aria-label={m.close()}
          onClick={() => void setSearch({ station: undefined })}
        >
          <IconX />
        </Button>
      </header>
      <FuelBoard station={station} />
      <Comparison station={station} />
      <div className="flex gap-2">
        <GoButton
          to={station}
          then={stop ? (trip.destination ?? undefined) : undefined}
          className="flex-1"
        />
        <Button
          asChild
          variant="secondary"
          size="icon-lg"
          className="size-14"
          aria-label={m.price_history()}
          title={m.price_history()}
        >
          <Link to="/history" search={{ station: station.id, fuel }}>
            <IconChartHistogram className="size-6" />
          </Link>
        </Button>
      </div>
      <Freshness id={station.id} />
    </section>
  )
}

/** All three prices, as on the station's sign; one is what the page is about. */
function FuelBoard({ station }: { station: Station }) {
  const { fuel: chosen } = useAppSearch()
  const setSearch = useSetSearch()
  return (
    <div
      role="group"
      aria-label={m.prices_heading()}
      className="grid grid-cols-3 gap-2"
    >
      {FUELS.map((fuel) => {
        const price = station.prices[fuel]
        return (
          <button
            key={fuel}
            type="button"
            aria-pressed={fuel === chosen}
            disabled={price == null}
            onClick={() => {
              setScope({ fuel })
              void setSearch({ fuel })
            }}
            className={cn(
              'grid min-w-0 justify-items-center gap-1.5 rounded-lg px-1 py-3 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card',
              fuel === chosen
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted enabled:hover:bg-accent',
            )}
          >
            <span className="truncate text-[13px] font-semibold">
              {fuelLabel(fuel)}
            </span>
            {price == null ? (
              <span className="text-[1.75rem] min-[375px]:text-[1.875rem] leading-none text-muted-foreground">
                <span className="sr-only">{m.unavailable()}</span>
                <span aria-hidden>—</span>
              </span>
            ) : (
              <PumpPrice
                price={price}
                className="text-[1.75rem] min-[375px]:text-[1.875rem]"
              />
            )}
          </button>
        )
      })}
    </div>
  )
}

/** Is that a good price? Next to the stations around. */
function Comparison({ station }: { station: Station }) {
  const { fuel } = useAppSearch()
  const { stations } = useStations()
  const stale = useStaleStations()
  const price = station.prices[fuel]
  // Out of date, it can't be compared: the notice below says so.
  const others = compareAround(stations, station, fuel, stale)
  if (price == null || !others) return null
  const { km, total, cheaper } = others
  const around = formatDistance(Math.ceil(km), getLocale())
  if (total === 1)
    return (
      <p className="text-[15px] text-muted-foreground">
        {m.detail_alone({ around })}
      </p>
    )
  const gap = medianGap(price, others.median)
  const amounts = { amount: cents(gap), tank: tankSaving(gap), around }
  return (
    <p className="text-[15px] text-pretty">
      <span
        className={cn(
          'font-semibold',
          gap < 0 && 'text-cheap',
          gap > 0 && 'text-dear',
        )}
      >
        {gap === 0
          ? m.detail_same({ around })
          : gap < 0
            ? m.detail_less(amounts)
            : m.detail_more(amounts)}
      </span>{' '}
      <span className="text-muted-foreground">
        {cheaper === 0
          ? m.detail_first()
          : cheaper === 1
            ? m.detail_cheaper_one()
            : m.detail_cheaper({
                count: formatCount(cheaper),
                total: formatCount(total - 1),
              })}
      </span>
    </p>
  )
}

/**
 * When its prices last moved. Below the buttons, so a warning that arrives
 * late can't push them from under a finger.
 */
function Freshness({ id }: { id: string }) {
  const { data, isPending } = useQuery(stationQueryOptions(id))
  const now = useNow()
  const station = data?.station
  if (isPending) return <Skeleton className="h-4 w-1/2" />
  if (!station) return null
  if (isStale(station.changedAt, station.seenAt))
    return (
      <StaleNotice
        changedAt={station.changedAt}
        seenAt={station.seenAt}
        trackedSince={data.first}
      />
    )
  const moved = new Date(station.changedAt * 1000)
  return (
    <p className="text-[13px] text-muted-foreground">
      {(station.changedAt <= data.first
        ? m.prices_unchanged_since_start
        : m.prices_changed)({ time: formatRelative(moved, getLocale(), now) })}
    </p>
  )
}
