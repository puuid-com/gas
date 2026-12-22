import { useEffect, useMemo, useState } from 'react'
import Map, { Layer, Marker, Source, useMap } from 'react-map-gl/maplibre'
import { IconMapPinFilled } from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'
import type { MapLayerMouseEvent } from 'react-map-gl/maplibre'
import type { Map as MapLibreMap } from 'maplibre-gl'

import { PumpPrice } from '#/components/PumpPrice'
import { useAppSearch, useOpenStation } from '#/hooks/use-app-search'
import { useStaleDays } from '#/hooks/use-stale'
import { useMapPlace } from '#/hooks/use-stations'
import { stationTitle } from '#/lib/i18n'
import { cn } from '#/lib/utils'
import { MAP_ID, mapStore, setInView } from '#/stores/map'
import { locationStore, setFollow } from '#/stores/location'
import { themeStore } from '#/stores/theme'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { MapPrices } from '#/hooks/use-map-prices'
import type { Station } from '#/lib/stations'

import { basemap } from './basemap'
import { addImage } from './images'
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
import { paletteOf } from './palette'
import { UserMarker } from './UserMarker'
import {
  useDriveCamera,
  useFraming,
  useOpeningView,
  visibleBounds,
} from './use-map-camera'
import { lineFeature, lineTo, useStationFeatures } from './use-station-features'

// MapLibre resolves its worker relative to its own module, which breaks once
// Vite pre-bundles it; point it at the emitted asset instead.
maplibregl.setWorkerUrl(workerUrl)

/** A finger lands this close to what it's after, in pixels. */
const REACH = 14

/** The station tapped, or the closest one within a finger's reach. */
function stationAt({ target: map, point, features }: MapLayerMouseEvent) {
  const hit = features?.at(0)
  if (hit) return hit.properties.id as string
  const around = map.queryRenderedFeatures(
    [
      [point.x - REACH, point.y - REACH],
      [point.x + REACH, point.y + REACH],
    ],
    { layers: ['stations-circle'] },
  )
  let nearest: string | undefined
  let reach = REACH
  for (const { geometry, properties } of around) {
    if (geometry.type !== 'Point') continue
    const [lng, lat] = geometry.coordinates
    const away = map.project([lng, lat]).dist(point)
    if (away <= reach) [nearest, reach] = [properties.id as string, away]
  }
  return nearest
}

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

/** Draws the price tags and road shields the map asks for. */
function MapImages() {
  const map = useMap().current?.getMap()
  useEffect(() => {
    map?.setMissingStyleImageResolver((id) => addImage(map, id))
    return () => {
      map?.setMissingStyleImageResolver(null)
    }
  }, [map])
  return null
}

/** The price to look at, on a sign by the road. The others are drawn tags. */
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
        <span
          className={cn(
            'rounded-xl border-2 border-foreground bg-primary px-2.5 py-1.5 font-sans text-3xl text-primary-foreground shadow-float group-focus-visible:ring-2 group-focus-visible:ring-ring dark:border-background',
            stale && 'bg-card text-muted-foreground',
            driving && 'px-3 text-5xl',
          )}
        >
          <span className="sr-only">{stationTitle(station)}</span>
          <PumpPrice price={price} />
        </span>
        <span
          aria-hidden
          className="h-3 w-1.5 rounded-b-full bg-foreground dark:bg-background"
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
