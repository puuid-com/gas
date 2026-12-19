import { IconRefresh } from '@tabler/icons-react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { z } from 'zod'
import { FuelToggleGroup } from '#/components/FuelToggle'
import { PlacePicker } from '#/components/history/place-picker'
import {
  CompareSection,
  RegionSection,
  SpreadSection,
  StaleList,
  StationDetails,
  StationTrend,
  Summary,
  TrendSection,
  WeekSection,
} from '#/components/history/sections'
import { Button } from '#/components/ui/button'
import { Skeleton } from '#/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import {
  useHistorySearch,
  useSetHistorySearch,
} from '#/hooks/use-history-search'
import { formatDay } from '#/lib/format'
import { QUEBEC, RANGES, rangeStart } from '#/lib/history'
import {
  cityHistoryQueryOptions,
  priceHistoryQueryOptions,
  staleListQueryOptions,
  stationHistoryQueryOptions,
} from '#/lib/history.query'
import { fuelLabel } from '#/lib/i18n'
import { priceSteps } from '#/lib/price-patterns'
import { FUELS } from '#/lib/stations'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { PriceHistory, PricePoint, Range } from '#/lib/history'
import type { PriceStep } from '#/lib/price-patterns'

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
  loader: ({ context: { queryClient }, deps }) =>
    Promise.all([
      queryClient.ensureQueryData(
        priceHistoryQueryOptions({
          fuel: deps.fuel,
          region: shownRegion(deps),
          range: deps.range,
        }),
      ),
      queryClient.ensureQueryData(staleListQueryOptions(shownRegion(deps))),
      deps.city &&
        !deps.station &&
        queryClient.ensureQueryData(
          cityHistoryQueryOptions({
            city: deps.city,
            fuel: deps.fuel,
            range: deps.range,
          }),
        ),
      deps.station &&
        queryClient.ensureQueryData(
          stationHistoryQueryOptions({
            id: deps.station,
            fuel: deps.fuel,
            range: deps.range,
          }),
        ),
    ]),
  head: () => ({
    meta: [{ title: `${m.history_title()} — ${m.app_name()}` }],
  }),
  pendingComponent: () => (
    <Shell>
      <div className="flex flex-col gap-4">
        <Skeleton className="h-9 w-full max-w-lg" />
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-12 w-40" />
        <Skeleton className="h-64 w-full" />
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

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 pt-6 pb-12">
      <h1 className="text-2xl font-semibold tracking-tight">
        {m.history_title()}
      </h1>
      {children}
    </div>
  )
}

function HistoryPage() {
  const search = useHistorySearch()
  const { fuel, range, station, city } = search
  const region = shownRegion(search)
  const { data: history } = useSuspenseQuery(
    priceHistoryQueryOptions({ fuel, region, range }),
  )

  if (history.last == null)
    return (
      <Shell>
        <p className="border p-6 text-sm text-muted-foreground">
          {m.history_empty()}
        </p>
      </Shell>
    )
  if (station) return <StationPage id={station} history={history} />
  if (city) return <CityPage city={city} history={history} />
  return (
    <PlacePage
      history={history}
      name={region ?? m.whole_province()}
      points={history.points}
      reference={region && m.history_quebec()}
      region={region}
    >
      <SpreadSection fuel={fuel} region={region} />
    </PlacePage>
  )
}

function CityPage({ city, history }: { city: string; history: PriceHistory }) {
  const { fuel, range } = useHistorySearch()
  const { data } = useSuspenseQuery(
    cityHistoryQueryOptions({ city, fuel, range }),
  )
  return (
    <PlacePage
      history={history}
      name={data?.name ?? city}
      points={data?.points ?? []}
      reference={m.history_quebec()}
    >
      <SpreadSection fuel={fuel} city={city} />
    </PlacePage>
  )
}

function StationPage({ id, history }: { id: string; history: PriceHistory }) {
  const { fuel, range } = useHistorySearch()
  const { data } = useSuspenseQuery(
    stationHistoryQueryOptions({ id, fuel, range }),
  )
  if (!data)
    return (
      <Shell>
        <Controls history={history} name={m.history_station()} />
        <p className="border p-6 text-sm text-muted-foreground">
          {m.history_station_unknown()}
        </p>
      </Shell>
    )
  const { station } = data
  const price = station.prices[fuel] ?? undefined
  return (
    <PlacePage
      history={history}
      name={station.brand ?? station.name}
      points={data.points}
      steps={priceSteps(
        data.changes,
        rangeStart(range, data.last),
        // A station that left the feed has no price after that.
        station.seenAt < data.last ? station.seenAt : data.checkedAt,
      )}
      reference={station.region}
      region={station.region}
      priceLabel={m.history_pump_price()}
      details={<StationDetails {...data} fuel={fuel} />}
      empty={
        price == null
          ? m.history_not_sold({ fuel: fuelLabel(fuel).toLowerCase() })
          : undefined
      }
    >
      <SpreadSection fuel={fuel} region={station.region} price={price} />
    </PlacePage>
  )
}

/** One place, whatever its size: its price, its trend, and what's around it. */
function PlacePage({
  history,
  name,
  points,
  steps,
  reference,
  region,
  priceLabel = m.history_median_price(),
  details,
  empty = m.history_place_empty(),
  children,
}: {
  history: PriceHistory
  name: string
  /** Its prices since `historyStart`, which can reach past the range. */
  points: ReadonlyArray<PricePoint>
  /** Every price over the range, for a station. */
  steps?: ReadonlyArray<PriceStep>
  /** What its prices are compared with, if anything. */
  reference?: string
  /** Marked in the regions table. */
  region?: string
  priceLabel?: string
  details?: React.ReactNode
  /** Why there are no prices. */
  empty?: string
  children: React.ReactNode
}) {
  const { fuel, range, station, city } = useHistorySearch()
  const since = rangeStart(range, history.last ?? 0)
  const shown = points.filter((p) => p.at >= since)

  return (
    <Shell>
      <Controls history={history} name={name} />
      {details}
      {(steps ?? shown).length > 0 ? (
        <>
          <Summary
            points={shown}
            steps={steps}
            place={name}
            fuel={fuel}
            priceLabel={priceLabel}
          />
          <div className="mt-6 flex flex-col gap-14">
            {steps ? (
              <StationTrend steps={steps} place={name} />
            ) : (
              <TrendSection points={shown} place={name} />
            )}
            <div className="grid gap-x-10 gap-y-14 lg:grid-cols-2">
              <WeekSection points={points} />
              {children}
            </div>
            {reference && (
              <CompareSection points={shown} reference={reference} />
            )}
          </div>
        </>
      ) : (
        <p className="border p-6 text-sm text-muted-foreground">{empty}</p>
      )}
      <div className="mt-8 flex flex-col gap-10">
        <RegionSection
          regions={history.regions}
          selected={region ?? (city ? undefined : QUEBEC)}
        />
        {!station && !city && <StaleList fuel={fuel} region={region} />}
        {history.first != null && (
          <p className="text-xs text-muted-foreground">
            {m.history_tracking({
              date: formatDay(history.first, getLocale()),
              count: history.snapshots,
            })}
          </p>
        )}
      </div>
    </Shell>
  )
}

/** Where, which fuel and how far back: these scope the whole page. */
function Controls({ history, name }: { history: PriceHistory; name: string }) {
  const { fuel, range } = useHistorySearch()
  const setSearch = useSetHistorySearch()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <PlacePicker
        name={name}
        regions={history.regions
          .map((r) => r.region)
          .filter((r) => r !== QUEBEC)
          .sort((a, b) => a.localeCompare(b))}
      />
      <FuelToggleGroup
        value={fuel}
        onValueChange={(value) => void setSearch({ fuel: value })}
        className="w-auto"
        itemClassName="flex-none px-3"
      />
      <ToggleGroup
        type="single"
        variant="outline"
        spacing={0}
        value={range}
        onValueChange={(value) => {
          if (value) void setSearch({ range: value as Range })
        }}
        aria-label={m.history_range()}
      >
        {RANGES.map((r) => (
          <ToggleGroupItem
            key={r}
            value={r}
            className="h-9 px-3 text-[13px] data-[state=on]:bg-foreground data-[state=on]:text-background"
          >
            {rangeLabel(r)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}

function rangeLabel(range: Range) {
  switch (range) {
    case '1w':
      return m.range_1w()
    case '1m':
      return m.range_1m()
    case '3m':
      return m.range_3m()
    case '1y':
      return m.range_1y()
  }
}
