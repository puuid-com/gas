import { IconRefresh } from '@tabler/icons-react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import * as z from 'zod/mini'
import { Answer } from '#/components/stats/Answer'
import { Curious } from '#/components/stats/Curious'
import { Heading, StationLine } from '#/components/stats/Heading'
import { HoursCard } from '#/components/stats/HourStrips'
import { RegionsCard } from '#/components/stats/Regions'
import { StaleList } from '#/components/stats/StaleList'
import { DaysCard, SlideCard } from '#/components/stats/Timing'
import { TrendCard } from '#/components/stats/Trend'
import { WhereCard } from '#/components/stats/Where'
import { Button } from '#/components/ui/button'
import { useHistorySearch } from '#/hooks/use-history-search'
import { formatDay, formatDayTime } from '#/lib/format'
import { QUEBEC, RANGES, RANGE_DAYS } from '#/lib/history'
import {
  cityHistoryQueryOptions,
  marketQueryOptions,
  placeHoursQueryOptions,
  regionHistoryQueryOptions,
  staleListQueryOptions,
  stationHistoryQueryOptions,
} from '#/lib/history.query'
import { fuelLabel } from '#/lib/i18n'
import { analyzeDays } from '#/lib/price-analysis'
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

const searchDefaults = { fuel: 'regular', range: '1m' } as const

const optionalText = (max: number) =>
  z.catch(
    z.optional(z.string().check(z.minLength(1), z.maxLength(max))),
    undefined,
  )

const searchSchema = z.object({
  fuel: z.catch(
    z._default(z.enum(FUELS), searchDefaults.fuel),
    searchDefaults.fuel,
  ),
  range: z.catch(
    z._default(z.enum(RANGES), searchDefaults.range),
    // "All" was an option until the history was cut to a year.
    ({ value }) => (value === 'all' ? '1y' : searchDefaults.range),
  ),
  region: optionalText(100),
  city: optionalText(200),
  station: optionalText(200),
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
      !station &&
        queryClient.ensureQueryData(
          placeHoursQueryOptions({ fuel, region, city }),
        ),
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
    meta: [{ title: `${m.stats_page_title()} — ${m.app_name()}` }],
  }),
  // Retain the last complete view on slow navigations, including its scroll position.
  pendingMs: Infinity,
  errorComponent: ({ reset }) => (
    <Page>
      <div className="flex flex-col items-start gap-4">
        <p className="text-lg">{m.error_loading()}</p>
        <Button onClick={reset}>
          <IconRefresh data-icon="inline-start" />
          {m.retry()}
        </Button>
      </div>
    </Page>
  ),
  component: HistoryPage,
})

const Page = ({ children }: { children: React.ReactNode }) => (
  <div className="mx-auto grid max-w-6xl gap-4 px-4 pt-2 pb-12 sm:px-6 lg:gap-6 lg:pt-6">
    {children}
  </div>
)

const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-3xl bg-card p-6 text-lg shadow-card">{children}</p>
)

function HistoryPage() {
  const search = useHistorySearch()
  const { data: market } = useSuspenseQuery(marketQueryOptions(search.fuel))
  if (market.checkedAt == null)
    return (
      <Page>
        <Note>{m.history_empty()}</Note>
      </Page>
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
      reference={region && m.whole_province()}
      region={region}
      where={<WhereCard fuel={fuel} region={region} />}
    />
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
      reference={m.whole_province()}
      where={<WhereCard fuel={fuel} city={city} />}
    />
  )
}

function StationPage({ id, market }: { id: string; market: Market }) {
  const { fuel, range } = useHistorySearch()
  const { data } = useSuspenseQuery(
    stationHistoryQueryOptions({ id, fuel, range }),
  )
  if (!data)
    return (
      <Page>
        <Heading name={m.history_station()} />
        <Note>{m.history_station_unknown()}</Note>
      </Page>
    )
  const { station } = data
  return (
    <PlacePage
      market={market}
      name={station.brand ?? station.name}
      history={data}
      reference={station.region}
      region={station.region}
      details={<StationLine {...data} fuel={fuel} />}
      empty={
        station.prices[fuel] == null
          ? m.history_not_sold({ fuel: fuelLabel(fuel).toLowerCase() })
          : undefined
      }
      where={<WhereCard fuel={fuel} region={station.region} station={id} />}
    />
  )
}

/** One place, whatever its size: the answer first, then the reasons for it. */
function PlacePage({
  market,
  name,
  history,
  reference,
  region,
  details,
  empty = m.history_place_empty(),
  where,
}: {
  market: Market
  name: string
  history: PlaceHistory | null
  /** The place whose prices it's compared with, if any. */
  reference?: string
  /** Marked in the regions table. */
  region?: string
  /** About a single station. */
  details?: React.ReactNode
  /** Why there are no prices. */
  empty?: string
  where: React.ReactNode
}) {
  const { fuel, range, station, city } = useHistorySearch()
  const points = history?.points ?? []
  const now = points.at(-1)
  const days = history?.days.slice(-RANGE_DAYS[range]) ?? []
  const stats = analyzeDays(days)
  const standing = priceStanding(points)
  const swing = dailySwing(points)
  // From the same weeks whatever the range, so the page doesn't change story.
  const jumps = priceJumps(dailyPrices(points))
  return (
    <Page>
      <Heading name={name}>
        {details ??
          (now && (
            <p className="mt-1.5 text-muted-foreground">
              {m.stats_checked({ time: formatDayTime(now.at, getLocale()) })}
            </p>
          ))}
      </Heading>
      {now ? (
        <>
          <Answer
            points={points}
            standing={standing}
            swing={swing}
            jumps={jumps}
            fuel={fuel}
            priceLabel={details ? m.stats_pump() : m.stats_middle()}
            reference={reference}
          />
          <HoursCard points={points} swing={swing} region={region} />
          <DaysCard points={points} />
          <TrendCard
            days={days}
            stats={stats}
            points={points}
            jumps={jumps}
            reference={reference}
          />
          {/* Where prices fall every evening, the day is the cycle. */}
          {jumps.length > 1 && !swing?.reliable && <SlideCard jumps={jumps} />}
          {where}
        </>
      ) : (
        <Note>{empty}</Note>
      )}
      <RegionsCard
        regions={market.regions}
        selected={region ?? (city ? undefined : QUEBEC)}
      />
      {stats && (
        <Curious
          days={days}
          stats={stats}
          points={points}
          reference={reference}
          ofStation={details != null}
        />
      )}
      {!station && !city && <StaleList fuel={fuel} region={region} />}
      {market.first != null && (
        <p className="px-1 text-[13px] text-muted-foreground">
          {m.history_tracking({ date: formatDay(market.first, getLocale()) })}
        </p>
      )}
    </Page>
  )
}
