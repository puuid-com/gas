import { useEffect } from 'react'
import { createFileRoute, stripSearchParams } from '@tanstack/react-router'
import { useSelector } from '@tanstack/react-store'
import { MapProvider } from 'react-map-gl/maplibre'
import { IconRefresh } from '@tabler/icons-react'
import { z } from 'zod'

import { Logo } from '#/components/Logo'
import { MapChrome } from '#/components/MapChrome'
import { Button } from '#/components/ui/button'
import { Skeleton } from '#/components/ui/skeleton'
import { parseLatLng } from '#/lib/geo'
import { FUELS } from '#/lib/stations'
import { stationsQueryOptions } from '#/lib/stations.query'
import { useTripStart } from '#/hooks/use-trip'
import { useWakeLock } from '#/hooks/use-wake-lock'
import { initLocation, locationStore } from '#/stores/location'
import { initTrip } from '#/stores/trip'
import { m } from '#/paraglide/messages'

const searchDefaults = {
  fuel: 'regular',
  view: 'map',
  tab: 'stations',
} as const

const latLng = z
  .string()
  .refine((value) => parseLatLng(value) != null)
  .optional()
  .catch(undefined)
// Search values are JSON-parsed first, so a name like "2020" arrives as a number.
const placeName = z.coerce.string().max(120).optional().catch(undefined)

const searchSchema = z.object({
  fuel: z.enum(FUELS).default(searchDefaults.fuel).catch(searchDefaults.fuel),
  view: z
    .enum(['map', 'list'])
    .default(searchDefaults.view)
    .catch(searchDefaults.view),
  tab: z
    .enum(['stations', 'trip', 'regions'])
    .default(searchDefaults.tab)
    .catch(searchDefaults.tab),
  region: z.string().optional().catch(undefined),
  /** City id (src/lib/cities.ts): only its stations show. */
  city: z.string().optional().catch(undefined),
  station: z.string().optional().catch(undefined),
  /** Trip destination as "lat,lng", with its display name. */
  to: latLng,
  toName: placeName,
  /** Trip start; absent means "my location". */
  from: latLng,
  fromName: placeName,
})

export type AppSearch = z.infer<typeof searchSchema>

export const Route = createFileRoute('/')({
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
