import { useMemo, useState } from 'react'
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre'
import { IconMapPinFilled } from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import type { Map as MapLibreMap } from 'maplibre-gl'

import { useAppSearch, useOpenStation } from '#/hooks/use-app-search'
import { useStaleDays } from '#/hooks/use-stale'
import { useMapPlace } from '#/hooks/use-stations'
import { cn } from '#/lib/utils'
import { MAP_ID, mapStore, setInView } from '#/stores/map'
import { locationStore, setFollow } from '#/stores/location'
import { themeStore } from '#/stores/theme'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { MapPrices } from '#/hooks/use-map-prices'
import type { Station } from '#/lib/stations'

import { basemap } from './basemap'
import {
  INTERACTIVE_LAYERS,
  ROUTE_SOURCE_ID,
  SOURCE_ID,
  TARGET_SOURCE_ID,
  circleLayer,
  labelLayer,
  routeLayers,
  selectedLayer,
  signSpaceLayer,
  targetLayer,
} from './layers'
import { MapImages } from './MapImages'
import { maplibregl } from './maplibre'
import { paletteOf } from './palette'
import { PriceSign } from './PriceSign'
import { stationAt } from './station-at'
import { UserMarker } from './UserMarker'
import {
  useDriveCamera,
  useFraming,
  useOpeningView,
  visibleBounds,
} from './use-map-camera'
import { lineFeature, lineTo, useStationFeatures } from './use-station-features'

export function StationMap({ prices }: { prices: MapPrices }) {
  const { station } = useAppSearch()
  const openStation = useOpenStation()
  const { trip, pick, sign } = prices
  const place = useMapPlace()
  const theme = useSelector(themeStore, (s) => s.resolved)
  const words = useSelector(mapStore, (s) => s.words)
  const pointed = useSelector(mapStore, (s) => s.pointed)
  const fix = useSelector(locationStore, (s) => s.fix)
  const driving = useSelector(locationStore, (s) => s.driving)
  const [map, setMap] = useState<MapLibreMap | null>(null)
  const [hovering, setHovering] = useState(false)
  const [blank, setBlank] = useState(false)

  const palette = paletteOf(theme)
  const line = trip.route.data?.line ?? null
  const opening = useOpeningView(line)
  const { onHandMove, stayHere, isAway } = useFraming({
    map,
    line,
    settled: opening.settled,
  })
  useDriveCamera(map, pick)

  const data = useStationFeatures(prices)
  const routeData = useMemo(() => line && lineFeature(line.coords), [line])
  // No route to follow: point from the car straight at the recommended station.
  const targetData = driving && fix && !line && pick ? lineTo(fix, pick) : null

  const listVisible = (target: MapLibreMap) => {
    if (!isAway()) setInView(visibleBounds(target))
  }

  if (blank)
    return (
      <p className="absolute inset-x-0 top-44 px-8 text-center text-lg text-balance text-muted-foreground lg:top-1/3">
        {m.map_blank()}
      </p>
    )
  return (
    <Map
      id={MAP_ID}
      mapLib={maplibregl}
      // Coming back to the map finds it drawn, not loading.
      reuseMaps
      initialViewState={opening.initial}
      mapStyle={basemap(theme, getLocale())}
      style={{ position: 'absolute', inset: 0 }}
      attributionControl={false}
      dragRotate={false}
      pitchWithRotate={false}
      touchPitch={false}
      interactiveLayerIds={INTERACTIVE_LAYERS}
      cursor={hovering ? 'pointer' : undefined}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onError={({ error }) => {
        if (error instanceof maplibregl.GPUInitializationError) setBlank(true)
        else console.error(error)
      }}
      onClick={(e) => {
        stayHere()
        const id = stationAt(e)
        if (id !== station) void openStation(id)
      }}
      onLoad={({ target }) => {
        // Bearing is ours to set (heading-up); two-finger twists only zoom.
        target.touchZoomRotate.disableRotation()
        // Else it's about to move to the user, and the list is there already.
        if (opening.settled || !fix) listVisible(target)
        setMap(target)
      }}
      onResize={({ target }) => listVisible(target)}
      onMoveEnd={({ target, originalEvent }) => {
        if (originalEvent) onHandMove()
        listVisible(target)
      }}
      // Every touch of the map pushes drive mode's automatic recentre back.
      onMove={(e) => {
        if (e.originalEvent) setFollow(false)
      }}
    >
      <MapImages />
      <Source id={SOURCE_ID} type="geojson" data={data}>
        <Layer {...circleLayer(palette, driving)} />
        <Layer {...selectedLayer(palette, pointed ?? station)} />
        <Layer
          {...labelLayer(palette, theme, {
            driving,
            signId: sign?.station.id,
            everyZoom: place != null || words !== '',
          })}
        />
        {sign && <Layer {...signSpaceLayer(sign.station.id, driving)} />}
      </Source>
      {targetData && (
        <Source id={TARGET_SOURCE_ID} type="geojson" data={targetData}>
          <Layer {...targetLayer(palette)} beforeId="stations-circle" />
        </Source>
      )}
      {routeData && (
        // Declared after the stations so they exist to slot under on re-add.
        <Source id={ROUTE_SOURCE_ID} type="geojson" data={routeData}>
          {routeLayers(palette).map((layer) => (
            <Layer key={layer.id} {...layer} beforeId="stations-circle" />
          ))}
        </Source>
      )}
      {sign && (
        <PriceMarker
          key={sign.station.id}
          station={sign.station}
          price={sign.price}
          driving={driving}
          onOpen={() => {
            stayHere()
            if (sign.station.id !== station) void openStation(sign.station.id)
          }}
        />
      )}
      <PlaceMarker />
      {fix && <UserMarker fix={fix} driving={driving} />}
    </Map>
  )
}

/** The one to go to. */
function PriceMarker({
  station,
  price,
  driving,
  onOpen,
}: {
  station: Station
  price: number
  driving: boolean
  onOpen: () => void
}) {
  const stale = useStaleDays(station.id) != null
  return (
    <Marker
      longitude={station.lng}
      latitude={station.lat}
      anchor="bottom"
      offset={[0, -6]}
      style={{ zIndex: 2 }}
    >
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          onOpen()
        }}
        className="group flex flex-col items-center outline-none"
      >
        <PriceSign
          station={station}
          price={price}
          className={cn(
            stale && 'bg-card text-muted-foreground',
            driving && 'px-3 text-5xl',
          )}
        />
      </button>
    </Marker>
  )
}

/** The address picked in the search. */
function PlaceMarker() {
  const place = useSelector(mapStore, (s) => s.place)
  if (!place) return null
  return (
    <Marker longitude={place.lng} latitude={place.lat} anchor="bottom">
      <IconMapPinFilled
        aria-label={place.name}
        className="size-9 text-user drop-shadow-[0_1px_2px_rgb(0_0_0/0.4)]"
      />
    </Marker>
  )
}
