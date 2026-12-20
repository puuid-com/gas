import { IconRefresh } from '@tabler/icons-react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { z } from 'zod'
import { FuelToggleGroup } from '#/components/FuelToggle'
import {
  RegionSection,
  SpreadSection,
  StaleList,
  StationDetails,
} from '#/components/history/places'
import { PlacePicker } from '#/components/history/place-picker'
import {
  HourSection,
  SlideSection,
  TrendSection,
  WeekSection,
} from '#/components/history/trends'
import { Verdict } from '#/components/history/verdict'
import { Button } from '#/components/ui/button'
import { Skeleton } from '#/components/ui/skeleton'
import {
  useHistorySearch,
  useSetHistorySearch,
} from '#/hooks/use-history-search'
import { formatDay } from '#/lib/format'
import { QUEBEC, RANGES } from '#/lib/history'
import {
  cityHistoryQueryOptions,
  marketQueryOptions,
  regionHistoryQueryOptions,
  staleListQueryOptions,
  stationHistoryQueryOptions,
} from '#/lib/history.query'
import { fuelLabel } from '#/lib/i18n'
import {
  dailyPrices,
  dailySwing,
  priceJumps,
  priceStanding,
} from '#/lib/price-patterns'
import { FUELS } from '#/lib/stations'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { Market, PlaceHistory } from '#/lib/history'
import type { Levels } from '#/lib/price-patterns'

const searchDefaults = { fuel: 'regular', range: '1m' } as const

const searchSchema = z.object({
  fuel: z.enum(FUELS).default(searchDefaults.fuel).catch(searchDefaults.fuel),
  range: z
    .enum(RANGES)
    .default(searchDefaults.range)
    // "All" was an option until the history was cut to a year.
    .catch(({ value }) => (value === 'all' ? '1y' : searchDefaults.range)),
  region: z.string().max(100).optional().catch(undefined),
  city: z.string().min(1).max(200).optional().catch(undefined),
  station: z.string().max(200).optional().catch(undefined),
})

export type HistorySearch = z.infer<typeof searchSchema>

/** A link can name several places: the most precise one is shown. */
const shownRegion = ({ region, city, station }: HistorySearch) =>
  station || city ? undefined : region

export const Route = createFileRoute('/_site/history')({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(searchDefaults)] },
  loaderDeps: ({ search }) => search,
  loader: ({ context: { queryClient }, deps }) => {
    const { city, station, fuel, range } = deps
    const region = shownRegion(deps)
    return Promise.all([
      queryClient.ensureQueryData(marketQueryOptions(fuel)),
      queryClient.ensureQueryData(staleListQueryOptions(region)),
      station
        ? queryClient.ensureQueryData(
            stationHistoryQueryOptions({ id: station, fuel, range }),
          )
        : city
          ? queryClient.ensureQueryData(
              cityHistoryQueryOptions({ city, fuel, range }),
            )
          : queryClient.ensureQueryData(
              regionHistoryQueryOptions({ region, fuel, range }),
            ),
    ])
  },
  head: () => ({
    meta: [{ title: `${m.history_title()} — ${m.app_name()}` }],
  }),
  pendingComponent: () => (
    <Shell>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-full max-w-lg" />
        <Skeleton className="h-96 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    </Shell>
  ),
  errorComponent: ({ reset }) => (
    <Shell>
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm">{m.error_loading()}</p>
        <Button variant="outline" onClick={reset}>
          <IconRefresh />
          {m.retry()}
        </Button>
      </div>
    </Shell>
  ),
  component: HistoryPage,
})

function Shell({
  children,
  controls,
}: {
  children: React.ReactNode
  controls?: React.ReactNode
}) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 pt-4 pb-12 sm:gap-5 sm:pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight max-sm:sr-only">
          {m.history_title()}
        </h1>
        {controls}
      </div>
      {children}
    </div>
  )
}

function HistoryPage() {
  const search = useHistorySearch()
  const { data: market } = useSuspenseQuery(marketQueryOptions(search.fuel))
  if (market.checkedAt == null)
    return (
      <Shell>
        <p className="border p-6 text-sm text-muted-foreground">
          {m.history_empty()}
        </p>
      </Shell>
    )
  if (search.station) return <StationPage id={search.station} market={market} />
  if (search.city) return <CityPage city={search.city} market={market} />
  return <RegionPage region={shownRegion(search)} market={market} />
}

function RegionPage({ region, market }: { region?: string; market: Market }) {
  const { fuel, range } = useHistorySearch()
  const { data } = useSuspenseQuery(
    regionHistoryQueryOptions({ region, fuel, range }),
  )
  return (
    <PlacePage
      market={market}
      name={region ?? m.whole_province()}
      history={data}
      reference={region && m.history_quebec()}
      region={region}
    >
      <SpreadSection fuel={fuel} region={region} />
    </PlacePage>
  )
}

function CityPage({ city, market }: { city: string; market: Market }) {
  const { fuel, range } = useHistorySearch()
  const { data } = useSuspenseQuery(
    cityHistoryQueryOptions({ city, fuel, range }),
  )
  return (
    <PlacePage
      market={market}
      name={data?.name ?? city}
      history={data}
      reference={m.history_quebec()}
    >
      <SpreadSection fuel={fuel} city={city} />
    </PlacePage>
  )
}

function StationPage({ id, market }: { id: string; market: Market }) {
  const { fuel, range } = useHistorySearch()
  const { data } = useSuspenseQuery(
    stationHistoryQueryOptions({ id, fuel, range }),
  )
  if (!data)
    return (
      <Shell controls={<Controls market={market} name={m.history_station()} />}>
        <p className="border p-6 text-sm text-muted-foreground">
          {m.history_station_unknown()}
        </p>
      </Shell>
    )
  const { station } = data
  return (
    <PlacePage
      market={market}
      name={station.brand ?? station.name}
      history={data}
      reference={station.region}
      region={station.region}
      priceLabel={m.history_pump_price()}
      details={<StationDetails {...data} fuel={fuel} />}
      empty={
        station.prices[fuel] == null
          ? m.history_not_sold({ fuel: fuelLabel(fuel).toLowerCase() })
          : undefined
      }
    >
      <SpreadSection fuel={fuel} region={station.region} station={station} />
    </PlacePage>
  )
}

/** With too little history to say what's low, every price is a usual one. */
const NO_LEVELS: Levels = { low: -Infinity, high: Infinity }

/** One place, whatever its size: its price, its trend, and what's around it. */
function PlacePage({
  market,
  name,
  history,
  reference,
  region,
  priceLabel = m.history_median_price(),
  details,
  empty = m.history_place_empty(),
  children,
}: {
  market: Market
  name: string
  history: PlaceHistory | null
  /** The place whose median its prices are compared with, if any. */
  reference?: string
  /** Marked in the regions table. */
  region?: string
  priceLabel?: string
  details?: React.ReactNode
  /** Why there are no prices. */
  empty?: string
  children: React.ReactNode
}) {
  const { fuel, station, city } = useHistorySearch()
  return (
    <Shell controls={<Controls market={market} name={name} />}>
      {details}
      {history?.points.length ? (
        <PlaceTrends
          history={history}
          name={name}
          reference={reference}
          priceLabel={priceLabel}
        >
          {children}
        </PlaceTrends>
      ) : (
        <p className="border p-6 text-sm text-muted-foreground">{empty}</p>
      )}
      <div className="mt-8 flex flex-col gap-10">
        <RegionSection
          regions={market.regions}
          selected={region ?? (city ? undefined : QUEBEC)}
        />
        {!station && !city && <StaleList fuel={fuel} region={region} />}
        {market.first != null && (
          <p className="text-xs text-muted-foreground">
            {m.history_tracking({
              date: formatDay(market.first, getLocale()),
            })}
          </p>
        )}
      </div>
    </Shell>
  )
}

function PlaceTrends({
  history,
  name,
  reference,
  priceLabel,
  children,
}: {
  history: PlaceHistory
  name: string
  reference?: string
  priceLabel: string
  children: React.ReactNode
}) {
  const { fuel } = useHistorySearch()
  const { points } = history
  const standing = priceStanding(points)
  const swing = dailySwing(points)
  // From the same weeks whatever the range, so the page doesn't change story.
  const jumps = priceJumps(dailyPrices(points))
  const levels = standing?.levels ?? NO_LEVELS
  return (
    <>
      <Verdict
        points={points}
        standing={standing}
        swing={swing}
        jumps={jumps}
        place={name}
        fuel={fuel}
        priceLabel={priceLabel}
        reference={reference}
      />
      <div className="mt-2 flex flex-col gap-10">
        <TrendSection
          history={history}
          jumps={jumps}
          reference={reference}
          place={name}
        />
        <div className="grid gap-x-10 gap-y-14 lg:grid-cols-2">
          <HourSection
            points={points}
            swing={swing}
            levels={levels}
            place={name}
          />
          <WeekSection points={points} />
        </div>
        {/* Where prices fall every evening, the day is the cycle. */}
        {jumps.length > 1 && !swing?.reliable && <SlideSection jumps={jumps} />}
        {children}
      </div>
    </>
  )
}

/** Where and which fuel: these scope the whole page. */
function Controls({ market, name }: { market: Market; name: string }) {
  const { fuel } = useHistorySearch()
  const setSearch = useSetHistorySearch()
  return (
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
      <PlacePicker
        name={name}
        regions={market.regions
          .map((r) => r.region)
          .filter((r) => r !== QUEBEC)
          .sort((a, b) => a.localeCompare(b))}
      />
      <FuelToggleGroup
        value={fuel}
        onValueChange={(value) => void setSearch({ fuel: value })}
        className="sm:w-auto"
        itemClassName="sm:flex-none sm:px-3"
      />
    </div>
  )
}
