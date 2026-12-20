import { useEffect } from 'react'
import {
  ScriptOnce,
  createFileRoute,
  stripSearchParams,
} from '@tanstack/react-router'
import { useSelector } from '@tanstack/react-store'
import { MapProvider } from 'react-map-gl/maplibre'
import { IconRefresh } from '@tabler/icons-react'
import { searchDefaults, searchSchema } from '#/lib/map-search'

import { MapChrome } from '#/components/MapChrome'
import { StationMap } from '#/components/map/StationMap'
import { Button } from '#/components/ui/button'
import { useGeoErrorToasts } from '#/hooks/use-geo-error-toasts'
import { useMapPrices } from '#/hooks/use-map-prices'
import { useCity, useStations } from '#/hooks/use-stations'
import { stationsQueryOptions } from '#/lib/stations.query'
import { useTripStart } from '#/hooks/use-trip'
import { useWakeLock } from '#/hooks/use-wake-lock'
import { initLocation, locationStore } from '#/stores/location'
import { initTrip } from '#/stores/trip'
import { panelScript } from '#/stores/map'
import { m } from '#/paraglide/messages'

export const Route = createFileRoute('/map')({
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(searchDefaults)] },
  // Map, geolocation and storage are browser-only.
  ssr: false,
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(stationsQueryOptions),
  pendingComponent: LoadingScreen,
  pendingMinMs: 0,
  errorComponent: ErrorScreen,
  component: App,
})

function App() {
  const driving = useSelector(locationStore, (s) => s.driving)
  const feed = useStations()
  const city = useCity()
  const prices = useMapPrices()
  useGeoErrorToasts()
  useWakeLock(driving)
  useTripStart()
  useEffect(() => {
    initTrip()
    void initLocation()
  }, [])

  return (
    <MapProvider>
      <MapChrome data={{ feed, city, prices }}>
        <StationMap prices={prices} />
      </MapChrome>
    </MapProvider>
  )
}

function LoadingScreen() {
  return (
    <MapProvider>
      <ScriptOnce children={panelScript} />
      <MapChrome />
    </MapProvider>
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
