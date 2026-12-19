import { useEffect } from 'react'
import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { useSelector } from '@tanstack/react-store'
import { MapProvider } from 'react-map-gl/maplibre'
import { IconRefresh } from '@tabler/icons-react'
import { searchDefaults, searchSchema } from '#/lib/map-search'

import { Logo } from '#/components/Logo'
import { MapChrome } from '#/components/MapChrome'
import { Button } from '#/components/ui/button'
import { Skeleton } from '#/components/ui/skeleton'
import { stationsQueryOptions } from '#/lib/stations.query'
import { useTripStart } from '#/hooks/use-trip'
import { useWakeLock } from '#/hooks/use-wake-lock'
import { initLocation, locationStore } from '#/stores/location'
import { initTrip } from '#/stores/trip'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/map')({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(searchDefaults)] },
  // Map, geolocation and storage are browser-only.
  ssr: false,
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(stationsQueryOptions),
  pendingComponent: LoadingScreen,
  errorComponent: ErrorScreen,
  component: App,
})

function App() {
  const driving = useSelector(locationStore, (s) => s.driving)
  useWakeLock(driving)
  useTripStart()
  useEffect(() => {
    initTrip()
    void initLocation()
  }, [])

  return (
    <MapProvider>
      <MapChrome />
    </MapProvider>
  )
}

function LoadingScreen() {
  return (
    <main aria-busy="true" className="flex h-dvh flex-col overflow-hidden">
      <div className="flex items-center gap-4 border-b p-4">
        <Logo />
        <Skeleton className="h-8 w-64" />
        <Skeleton className="ml-auto size-8" />
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="hidden w-[clamp(24rem,32vw,32rem)] flex-col gap-4 border-r p-4 lg:flex">
          <Skeleton className="h-10 shrink-0" />
          {Array.from({ length: 10 }, (_, i) => (
            <Skeleton key={i} className="h-14 shrink-0" />
          ))}
        </div>
        <div className="flex flex-1 flex-col bg-muted/60">
          <div className="mt-auto grid gap-4 border-t bg-background p-4">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-20" />
          </div>
        </div>
      </div>
    </main>
  )
}

function ErrorScreen({ reset }: { reset: () => void }) {
  return (
    <div className="grid h-dvh place-items-center p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <p className="text-sm">{m.error_loading()}</p>
        <Button variant="outline" onClick={reset}>
          <IconRefresh />
          {m.retry()}
        </Button>
      </div>
    </div>
  )
}
