import { Suspense, useEffect } from 'react'
import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { MapProvider } from 'react-map-gl/maplibre'
import { IconRefresh, IconSearch } from '@tabler/icons-react'
import { FuelToggle } from '#/components/FuelToggle'
import { DriveBar, MapBar } from '#/components/map/MapBar'
import { MapButtons } from '#/components/map/MapButtons'
import { MapFrame } from '#/components/map/MapFrame'
import { MapKey } from '#/components/map/MapKey'
import { Panel } from '#/components/map/Panel'
import { Sheet } from '#/components/map/Sheet'
import {
  Handle,
  Heading,
  SheetFrame,
  TopRows,
} from '#/components/map/SheetFrame'
import { StationMap, preloadMap } from '#/components/map/lazy-map'
import { useExpectedView } from '#/components/map/use-map-camera'
import { RowSkeletons } from '#/components/stations/RowSkeletons'
import { Button } from '#/components/ui/button'
import { Skeleton } from '#/components/ui/skeleton'
import { Toaster } from '#/components/ui/sonner'
import { useAppSearch } from '#/hooks/use-app-search'
import { useGeoErrorToasts } from '#/hooks/use-geo-error-toasts'
import { useMapPrices } from '#/hooks/use-map-prices'
import { useTripStart } from '#/hooks/use-trip'
import { useWakeLock } from '#/hooks/use-wake-lock'
import { useWide } from '#/hooks/use-wide'
import { staleStationsQueryOptions } from '#/lib/history.query'
import { isTrip, searchDefaults, searchSchema } from '#/lib/map-search'
import { SOURCE_URL } from '#/lib/stations'
import { stationsQueryOptions } from '#/lib/stations.query'
import { initLocation } from '#/stores/location'
import { rememberTab } from '#/stores/tabs'
import { initTrip } from '#/stores/trip'
import { m } from '#/paraglide/messages'

/** Asked for along with the page, while its own code still loads. */
const early = (href: string) => ({
  rel: 'preload',
  href,
  as: 'fetch',
  crossOrigin: 'anonymous' as const,
})

export const Route = createFileRoute('/map')({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(searchDefaults)] },
  // Map, geolocation and storage are browser-only.
  ssr: false,
  loader: ({ context: { queryClient } }) => {
    preloadMap()
    // In time for the list, so no outdated price makes the top of it.
    void queryClient.prefetchQuery(staleStationsQueryOptions)
    return queryClient.ensureQueryData(stationsQueryOptions)
  },
  head: () => ({
    links: [
      // Where the map's tiles are.
      early('https://tiles.openfreemap.org/planet'),
      // Coming from another page, the prices are here already.
      ...(import.meta.env.SSR ? [early(SOURCE_URL)] : []),
    ],
  }),
  pendingComponent: LoadingScreen,
  pendingMinMs: 0,
  errorComponent: ErrorScreen,
  component: App,
})

function App() {
  const search = useAppSearch()
  const wide = useWide()
  const prices = useMapPrices()
  const { driving, trip } = prices
  // The planner has a heading of its own.
  const planning = isTrip(search) && (wide || search.view === 'list')
  useGeoErrorToasts()
  useWakeLock(driving)
  useTripStart()
  useExpectedView()
  useEffect(() => {
    initTrip()
    void initLocation()
  }, [])
  useEffect(() => rememberTab(search), [search])

  return (
    <MapProvider>
      <MapFrame
        driving={driving}
        bar={driving ? <DriveBar /> : planning ? null : <MapBar trip={trip} />}
        panel={<Panel prices={prices} wide={wide} />}
        sheet={!wide && <Sheet prices={prices} />}
        corners={
          <>
            <MapKey />
            <MapButtons />
          </>
        }
      >
        <Suspense>
          <StationMap prices={prices} />
        </Suspense>
      </MapFrame>
      <Toaster position="top-center" />
    </MapProvider>
  )
}

/** The page as it will be, drawn by the server while the prices load. */
function LoadingScreen() {
  const search = useAppSearch()
  const trip = isTrip(search)
  const title = trip
    ? m.trip_best()
    : search.city || search.region
      ? m.near_cheapest()
      : m.list_here()
  return (
    <MapFrame
      busy
      bar={
        !(trip && search.view === 'list') && (
          <div className="grid gap-2 px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2 lg:p-0">
            <div className="flex h-12 items-center gap-3 rounded-full bg-card pl-4 text-muted-foreground shadow-float max-lg:mr-14 lg:shadow-card">
              <IconSearch aria-hidden className="size-5 text-foreground" />
              {!trip && m.search_map_placeholder()}
            </div>
            <FuelToggle
              value={search.fuel}
              onChange={() => {}}
              className="bg-card shadow-float [--segment:var(--secondary)] lg:shadow-card"
            />
          </div>
        )
      }
      panel={
        <div className="grid gap-4 px-5 pt-5">
          <h2 className="text-xl leading-tight font-bold tracking-tight">
            {title}
          </h2>
          <Skeleton className="h-4 w-48" />
          <div className="-mx-3">
            <RowSkeletons count={8} />
          </div>
        </div>
      }
      sheet={
        <SheetFrame>
          <Handle />
          <Heading title={title} />
          <TopRows />
        </SheetFrame>
      }
    />
  )
}

function ErrorScreen({ reset }: { reset: () => void }) {
  return (
    <div className="grid h-dvh place-items-center p-6">
      <div className="grid justify-items-center gap-4 text-center">
        <p className="text-lg">{m.error_loading()}</p>
        <Button onClick={reset}>
          <IconRefresh data-icon="inline-start" />
          {m.retry()}
        </Button>
      </div>
    </div>
  )
}
