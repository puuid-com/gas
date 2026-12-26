import { Suspense, useEffect } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { IconArrowRight, IconRoute } from '@tabler/icons-react'
import {
  CatchBoundary,
  Link,
  createFileRoute,
  redirect,
} from '@tanstack/react-router'
import { useSelector } from '@tanstack/react-store'
import { Card } from '#/components/Card'
import { HoursChart } from '#/components/charts/HoursChart'
import { Hero } from '#/components/home/Hero'
import { NearMe } from '#/components/home/NearMe'
import { HomeMap, preloadHomeMap } from '#/components/map/lazy-map'
import { StatsLink } from '#/components/home/StatsLink'
import { useCheapest } from '#/hooks/use-cheapest'
import { useLiveToday } from '#/hooks/use-live-today'
import { getCities, useStationFeed } from '#/hooks/use-stations'
import { cityNear } from '#/lib/cities'
import { todayQueryOptions } from '#/lib/history.query'
import { cents, hoursText } from '#/lib/i18n'
import { searchSchema } from '#/lib/map-search'
import { SOURCE_URL } from '#/lib/stations'
import { initLocation, locateOnce, locationStore } from '#/stores/location'
import { readScope, setScope, useScope } from '#/stores/scope'
import { rememberTown } from '#/stores/tabs'
import { m } from '#/paraglide/messages'
import type { FuelToday } from '#/lib/today'

export const Route = createFileRoute('/_site/')({
  beforeLoad: ({ location }) => {
    // Older station, trip and filtered-map links used the homepage.
    if (
      Object.keys(location.search).some((key) =>
        Object.hasOwn(searchSchema.shape, key),
      )
    ) {
      throw redirect({
        to: '/map',
        search: searchSchema.parse(location.search),
        replace: true,
      })
    }
  },
  loader: ({ context: { queryClient } }) =>
    queryClient.prefetchQuery(todayQueryOptions(readScope().place)),
  head: () => ({
    // The stations are already on their way when the page's code starts.
    links: [
      {
        rel: 'preload',
        href: SOURCE_URL,
        as: 'fetch',
        crossOrigin: 'anonymous',
      },
    ],
  }),
  component: Home,
})

/** Their town, once we know where they are and haven't been told otherwise. */
function useTown() {
  const { data } = useStationFeed()
  const fix = useSelector(locationStore, (s) => s.fix)
  return fix && data
    ? cityNear(getCities(data.stations).values(), fix)?.id
    : undefined
}

function Home() {
  const { fuel, place } = useScope()
  const town = useTown()
  const located = useSelector(locationStore, (s) => s.fix != null)
  const tried = useSelector(locationStore, (s) => s.tried)
  const { data: checked } = useQuery({
    ...todayQueryOptions(place ?? (town ? { city: town } : undefined)),
    placeholderData: keepPreviousData,
  })
  const today = useLiveToday(checked, fuel)
  const nearMe = !place && located
  const now = today?.fuels[fuel]
  // Of the place on the sign, even when the list is about around them.
  const inPlace = useCheapest({ fuel, place: today?.place, nearMe: false })

  useEffect(() => {
    void initLocation(false)
    preloadHomeMap()
  }, [])
  // The other pages open on the same town, even when it was only guessed.
  const shown = today?.place
  useEffect(() => rememberTown(shown), [shown])

  const goNearMe = () => {
    setScope({ place: undefined })
    void locateOnce(false)
  }

  return (
    <>
      <Hero
        today={today}
        fuel={fuel}
        lowest={today ? inPlace?.candidates.at(0)?.price : undefined}
        nearMe={nearMe}
        onFuel={(next) => setScope({ fuel: next })}
        onPlace={(next) => (next ? setScope({ place: next }) : goNearMe())}
      >
        {/* About to be around them: don't flash the town first. */}
        {tried && (
          // The page says it all without it.
          <CatchBoundary getResetKey={() => 'map'} errorComponent={() => null}>
            <Suspense>
              <HomeMap fuel={fuel} place={today?.place} nearMe={nearMe} />
            </Suspense>
          </CatchBoundary>
        )}
      </Hero>
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-4 px-4 pt-4 sm:px-6 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-6 lg:pt-6">
        <div className="min-w-0 lg:row-span-2">
          <NearMe
            fuel={fuel}
            place={today?.place}
            nearMe={nearMe}
            onNearMe={goNearMe}
          />
        </div>
        <div className="min-w-0 lg:col-start-2 lg:row-start-2">
          <TripPrompt />
        </div>
        {now && (
          <Card
            title={m.when_title()}
            answer={bestTime(now)}
            className="lg:col-start-2 lg:row-start-1"
          >
            <HoursChart
              hours={now.hours}
              cheapest={now.swing?.reliable ? now.swing : undefined}
              label={m.when_title()}
            />
            <StatsLink fuel={fuel} place={today.place} />
          </Card>
        )}
      </div>
    </>
  )
}

/** The hours to wait for on a usual day. */
function bestTime({ swing }: FuelToday) {
  if (!swing) return m.when_short()
  if (!swing.reliable) return m.when_flat()
  return m.when_best({
    when: hoursText(swing),
    amount: cents(swing.cents),
  })
}

function TripPrompt() {
  const { fuel } = useScope()
  return (
    <Link
      to="/map"
      search={{ fuel, tab: 'trip', view: 'list' }}
      className="group flex items-center gap-3 rounded-3xl bg-primary-foreground p-5 text-white shadow-card outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:gap-4 sm:p-6 dark:bg-secondary"
    >
      <span className="shrink-0 text-primary">
        <IconRoute aria-hidden className="size-8" />
      </span>
      <span className="flex-1">
        <span className="block text-xl leading-tight font-bold tracking-tight">
          {m.trip_ask()}
        </span>
        <span className="mt-1 block text-sm leading-snug text-pretty opacity-80 lg:text-base">
          {m.trip_ask_detail()}
        </span>
      </span>
      <IconArrowRight
        aria-hidden
        className="size-6 shrink-0 group-hover:text-primary"
      />
    </Link>
  )
}
