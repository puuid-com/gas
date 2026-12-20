import { PriceRange } from '#/components/PriceRange'
import { IconChartLine, IconX } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { DirectionsButton } from '#/components/DirectionsButton'
import { StaleTag, useStaleDays } from '#/components/StaleMark'
import { StationFreshness } from '#/components/StationFreshness'
import { RegionStar, TierBar } from '#/components/TierMark'
import { Button } from '#/components/ui/button'
import { Skeleton } from '#/components/ui/skeleton'
import { useSelector } from '@tanstack/react-store'
import { alongKmLabel, offsetLabel } from '#/components/TripParts'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useTrip } from '#/hooks/use-trip'
import { useFuelStats, useStations } from '#/hooks/use-stations'
import { formatSignedCents } from '#/lib/format'
import { medianGap } from '#/lib/pricing'
import { PriceSign, PumpPrice } from '#/components/PumpPrice'
import { distanceKm, formatDistance } from '#/lib/geo'
import { locationStore } from '#/stores/location'
import { fuelLabel, stationSubtitle, stationTitle } from '#/lib/i18n'
import type { Station } from '#/lib/stations'
import type { LngLat } from '#/lib/geo'
import { FUELS } from '#/lib/stations'
import { cn } from '#/lib/utils'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'

const COMPACT = 'flex flex-col gap-4 p-4'
const ADDRESS = 'flex min-h-17 items-start gap-3'
const PRICE =
  'flex min-h-27 flex-wrap items-end justify-between gap-x-4 gap-y-3'

export function StationDetailSkeleton() {
  const { fuel } = useAppSearch()
  return (
    <>
      <div className={cn(COMPACT, 'lg:hidden')}>
        <div className={ADDRESS}>
          <div className="grid flex-1 gap-3 pt-1">
            <Skeleton className="h-5 w-1/2" />
            <Skeleton className="h-3 w-4/5" />
          </div>
          <IconX className="m-3.5 size-5" />
        </div>
        <div className={PRICE}>
          <div className="grid min-h-27 content-start gap-1">
            <p className="text-sm text-muted-foreground">{fuelLabel(fuel)}</p>
            <Skeleton className="h-20 w-28" />
          </div>
        </div>
        <Skeleton className="h-16 mounted:h-14" />
      </div>
      <div className="hidden lg:block">
        <div className="grid min-h-24 content-start gap-3 p-4">
          <Skeleton className="h-5 w-1/2" />
          <Skeleton className="h-3 w-4/5" />
        </div>
        <div className="grid grid-cols-3 divide-x border-y">
          {FUELS.map((f) => (
            <div key={f} className="p-3 text-xs text-muted-foreground">
              {fuelLabel(f)}
              <Skeleton className="mt-1 h-7.5 w-16" />
            </div>
          ))}
        </div>
        <div className="grid gap-5 p-4">
          <div className="grid gap-4">
            <div className="grid h-10.5 content-center gap-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
            <PriceRange
              range={null}
              className="border-y bg-muted/30 py-3 text-center"
            />
          </div>
          <Skeleton className="h-7 w-30" />
          <Skeleton className="h-14" />
        </div>
      </div>
    </>
  )
}

export function StationDetail({
  id,
  median,
}: {
  id: string
  median?: number | null
}) {
  const { byId } = useStations()
  const { fuel } = useAppSearch()
  const setSearch = useSetSearch()
  const locale = getLocale()
  const fix = useSelector(locationStore, (s) => s.fix)
  const driving = useSelector(locationStore, (s) => s.driving)
  const trip = useTrip()

  const station = byId.get(id)
  // Its place on the trip, when it's in the corridor.
  const stop = trip.along?.candidates.find((c) => c.station.id === id)
  if (!station) return null

  const subtitle = stationSubtitle(station)
  const then = stop ? (trip.destination ?? undefined) : undefined
  const compactDetail = (
    <CompactDetail
      median={median}
      station={station}
      then={then}
      driving={driving}
    />
  )
  if (driving) return compactDetail

  return (
    <>
      {compactDetail}
      <section
        aria-label={stationTitle(station)}
        className="hidden flex-col lg:flex"
      >
        <div className="flex min-h-24 items-start gap-3 px-4 pt-4 pb-3">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-xl font-semibold tracking-tight">
              {stationTitle(station)}
            </h2>
            {subtitle && (
              <p className="truncate text-sm text-muted-foreground">
                {subtitle}
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              {station.address}
              {stop ? (
                <span className="tabular-nums">
                  {' · '}
                  {alongKmLabel(stop.alongKm)} ·{' '}
                  {offsetLabel(stop, trip.detours)}
                </span>
              ) : (
                fix && (
                  <span className="tabular-nums">
                    {' · '}
                    {formatDistance(distanceKm(fix, station), locale)}{' '}
                    <span className="opacity-70">({m.straight_line()})</span>
                  </span>
                )
              )}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="-mt-1 -mr-2"
            aria-label={m.close()}
            onClick={() => setSearch({ station: undefined })}
          >
            <IconX className="size-5" />
          </Button>
        </div>

        <div
          className="grid grid-cols-3 border-y"
          role="group"
          aria-label={m.prices_heading()}
        >
          {FUELS.map((f) => {
            const p = station.prices[f]
            return (
              <button
                key={f}
                type="button"
                aria-pressed={f === fuel}
                onClick={() => setSearch({ fuel: f })}
                className={cn(
                  'border-r px-3 py-3 text-left transition-colors last:border-r-0 hover:bg-muted/60',
                  f === fuel
                    ? 'bg-foreground text-background hover:bg-foreground'
                    : 'text-muted-foreground',
                )}
              >
                <div className="text-xs">{fuelLabel(f)}</div>
                <div
                  className={cn(
                    'mt-1 flex text-3xl',
                    p == null && 'text-base font-normal',
                  )}
                >
                  {p == null ? '—' : <PumpPrice price={p} />}
                </div>
              </button>
            )
          })}
        </div>

        <div className="flex flex-col gap-5 p-4">
          <RegionalPrice station={station} />
          <Button variant="outline" size="sm" className="self-start" asChild>
            <Link to="/history" search={{ station: id, fuel }}>
              <IconChartLine data-icon="inline-start" />
              {m.price_history()}
            </Link>
          </Button>
          <DirectionsButton size="lg" to={station} then={then} />
          <StationFreshness id={id} />
        </div>
      </section>
    </>
  )
}

function CompactDetail({
  median,
  station,
  then,
  driving,
}: {
  median?: number | null
  station: Station
  then?: LngLat
  driving: boolean
}) {
  const { fuel } = useAppSearch()
  const setSearch = useSetSearch()
  const staleDays = useStaleDays(station.id)
  const fix = useSelector(locationStore, (s) => s.fix)
  const price = station.prices[fuel]
  const locale = getLocale()
  return (
    <section
      aria-label={stationTitle(station)}
      className={cn(COMPACT, !driving && 'lg:hidden')}
    >
      <div className={ADDRESS}>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold tracking-tight break-words">
            {stationTitle(station)}
          </h2>
          <p className="text-sm text-muted-foreground break-words">
            {station.address}
          </p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="size-12 shrink-0"
          aria-label={m.close()}
          onClick={() => setSearch({ station: undefined })}
        >
          <IconX className="size-5" />
        </Button>
      </div>
      <div className={PRICE}>
        {fix && (
          <div>
            <p className="text-sm text-muted-foreground">
              {m.sort_distance()} · {m.straight_line()}
            </p>
            <p className="font-bold tabular-nums tracking-tight text-[clamp(1.875rem,9vw,2.5rem)] leading-tight">
              {formatDistance(distanceKm(fix, station), locale)}
            </p>
          </div>
        )}
        <div className="grid min-h-27 content-start gap-1">
          <p className="text-sm text-muted-foreground">{fuelLabel(fuel)}</p>
          {price == null ? (
            <p className="text-xl">{m.unavailable()}</p>
          ) : (
            <PriceSign
              price={price}
              median={median}
              stale={staleDays != null}
              className="text-[clamp(2.5rem,12vw,3rem)]"
            />
          )}
          {staleDays != null && <StaleTag days={staleDays} />}
        </div>
      </div>
      <DirectionsButton to={station} then={then} size="xl" />
    </section>
  )
}

function RegionalPrice({ station }: { station: Station }) {
  const { fuel } = useAppSearch()
  const stats = useFuelStats(fuel)
  const stale = useStaleDays(station.id)
  const price = station.prices[fuel]
  const rank = stats.ranks.get(station.id)
  const region = stats.byRegion.get(station.region)
  if (price == null || !rank || !region) return null
  const delta = medianGap(price, region.median)
  return (
    <div className="grid gap-4">
      <div className="flex min-h-10.5 items-stretch gap-2.5 text-sm">
        <TierBar tier={rank.tier} />
        <div className="flex flex-col gap-0.5">
          <span className="flex items-center gap-1.5 font-medium">
            {rank.regionCheapest && <RegionStar />}
            {rank.rank === 1
              ? m.rank_first({
                  region: station.region,
                  total: rank.total,
                })
              : m.rank_nth({
                  region: station.region,
                  rank: rank.rank,
                  total: rank.total,
                })}
          </span>

          {stale == null && (
            <span className="text-muted-foreground">
              {m.vs_regional_median({
                amount: formatSignedCents(delta, getLocale()),
              })}
            </span>
          )}
        </div>
      </div>

      <PriceRange
        range={region}
        className="border-y bg-muted/30 py-3 text-center"
      />
    </div>
  )
}
