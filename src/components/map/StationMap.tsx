import { useMemo, useRef, useState } from 'react'
import Map, {
  AttributionControl,
  Layer,
  Marker,
  ScaleControl,
  Source,
} from 'react-map-gl/maplibre'
import { IconMapPinFilled } from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import type { MapLayerMouseEvent, MapRef } from 'react-map-gl/maplibre'
import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import type { Map as MapLibreMap } from 'maplibre-gl'

import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useDriveAhead } from '#/hooks/use-drive'
import { useCity } from '#/hooks/use-stations'
import { useTrip } from '#/hooks/use-trip'
import { mapPadding, mapStore } from '#/stores/map'
import { locationStore, setFollow } from '#/stores/location'
import { themeStore } from '#/stores/theme'
import type { Bounds } from '#/lib/geo'
import { TIERS } from '#/lib/pricing'

import {
  INTERACTIVE_LAYERS,
  ROUTE_SOURCE_ID,
  SOURCE_ID,
  TARGET_SOURCE_ID,
  circleLayer,
  labelLayer,
  pickLayer,
  pillImageId,
  routeLayers,
  selectedLayer,
  starLayer,
  targetLayer,
} from './layers'
import { drawPill, readPalette } from './palette'
import { styleHighways } from './highways'
import { UserMarker } from './UserMarker'
import { lineFeature, lineTo, useStationFeatures } from './use-station-features'
import { useDriveCamera, useFraming } from './use-map-camera'

const STYLES = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
}

/** Southern Quebec, where nearly every station is. */
const INITIAL_BOUNDS: Bounds = [
  [-79.6, 45.0],
  [-64.2, 49.2],
]

export const MAP_ID = 'main'

// MapLibre resolves its worker relative to its own module, which breaks once
// Vite pre-bundles it; point it at the emitted asset instead.
maplibregl.setWorkerUrl(workerUrl)

export function StationMap() {
  const { station } = useAppSearch()
  const city = useCity()
  const setSearch = useSetSearch()
  const theme = useSelector(themeStore, (s) => s.resolved)
  const mapRef = useRef<MapRef | null>(null)
  const clickedRef = useRef<string | undefined>(undefined)
  const [hovering, setHovering] = useState(false)
  // Symbol layers wait for their pill images so no tile is laid out without them.
  const [pillsFor, setPillsFor] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const fix = useSelector(locationStore, (s) => s.fix)
  const driving = useSelector(locationStore, (s) => s.driving)

  // CSS tokens change with the theme class; re-read them when it flips.
  const palette = useMemo(() => readPalette(), [theme])

  const trip = useTrip()
  const line = trip.route.data?.line ?? null
  // Drive mode's recommended station: its own pin, and the camera frames it.
  const pick = useDriveAhead(trip)?.decision?.pick.station ?? null

  const syncView = (e: { target: MapLibreMap }) => {
    const map = e.target
    const b = map.getBounds()
    mapStore.setState((s) => ({
      ...s,
      bounds: [
        [b.getWest(), b.getSouth()],
        [b.getEast(), b.getNorth()],
      ],
      zoom: map.getZoom(),
    }))
  }

  const data = useStationFeatures(trip)
  const routeData = useMemo(() => line && lineFeature(line.coords), [line])
  // No route to follow: point from the car straight at the recommended station.
  const targetData = driving && fix && !line && pick ? lineTo(fix, pick) : null

  useFraming({ mapRef, clickedRef, loaded, line })
  useDriveCamera({ mapRef, loaded, pick })

  const onClick = (e: MapLayerMouseEvent) => {
    const id = e.features?.[0]?.properties.id as string | undefined
    clickedRef.current = id
    setSearch({ station: id })
  }

  // A pinch or wheel zoom is the driver taking over, like a drag.
  const onZoomStart = (e: { originalEvent?: unknown }) => {
    if (e.originalEvent) setFollow(false)
  }

  const addPills = (map: MapLibreMap) => {
    const current = themeStore.state.resolved
    const colors = readPalette()
    for (const t of [...TIERS, 'pick' as const]) {
      const id = pillImageId(current, t)
      if (map.hasImage(id)) continue
      const pill = drawPill(t, colors)
      map.addImage(id, pill.data, pill.options)
    }
    setPillsFor(current)
  }

  return (
    <Map
      id={MAP_ID}
      mapLib={maplibregl}
      ref={mapRef}
      initialViewState={{
        bounds: INITIAL_BOUNDS,
        // Chrome isn't measured yet on first paint; approximate its footprint.
        fitBoundsOptions: {
          padding: matchMedia('(min-width: 1024px)').matches
            ? mapPadding()
            : { top: 150, bottom: 190, left: 16, right: 16 },
        },
      }}
      mapStyle={STYLES[theme]}
      style={{ position: 'absolute', inset: 0 }}
      attributionControl={false}
      dragRotate={false}
      pitchWithRotate={false}
      touchPitch={false}
      interactiveLayerIds={INTERACTIVE_LAYERS}
      cursor={hovering ? 'pointer' : undefined}
      onMouseEnter={() => setHovering(true)}
      onMouseLeave={() => setHovering(false)}
      onClick={onClick}
      onLoad={(e) => {
        // Bearing is ours to set (heading-up); two-finger twists only zoom.
        e.target.touchZoomRotate.disableRotation()
        addPills(e.target)
        styleHighways(e.target)
        // A theme switch swaps the style, which drops custom images and paint.
        e.target.on('style.load', () => {
          addPills(e.target)
          styleHighways(e.target)
        })
        syncView(e)
        setLoaded(true)
      }}
      onMoveEnd={syncView}
      // Every touch of the map pushes drive mode's automatic recentre back.
      onMove={(e) => {
        if (e.originalEvent) setFollow(false)
      }}
      onDragStart={() => setFollow(false)}
      onZoomStart={onZoomStart}
    >
      <AttributionControl compact position="bottom-left" />
      <ScaleControl position="bottom-left" unit="metric" maxWidth={96} />
      <Source id={SOURCE_ID} type="geojson" data={data}>
        <Layer {...circleLayer(palette)} />
        <Layer {...selectedLayer(palette, station)} />
        {pillsFor === theme && (
          <Layer
            {...labelLayer(palette, theme, driving, pick?.id, city != null)}
          />
        )}
        {pillsFor === theme && (
          <Layer {...starLayer(palette, theme, driving, pick?.id)} />
        )}
        {pillsFor === theme && (
          <Layer {...pickLayer(palette, theme, pick?.id)} />
        )}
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
      <PlaceMarker />
      {fix && <UserMarker fix={fix} driving={driving} />}
    </Map>
  )
}

/** The place picked in the search bar. */
function PlaceMarker() {
  const place = useSelector(mapStore, (s) => s.place)
  if (!place) return null
  return (
    <Marker longitude={place.lng} latitude={place.lat} anchor="bottom">
      <IconMapPinFilled
        aria-label={place.name}
        className="size-9 text-foreground drop-shadow-[0_1px_2px_rgb(0_0_0/0.4)]"
      />
    </Marker>
  )
}
