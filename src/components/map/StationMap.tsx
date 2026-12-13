import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import { useCity } from '#/hooks/use-stations'
import { PriceSign } from '#/components/PumpPrice'
import { Button } from '#/components/ui/button'
import { useStaleDays } from '#/components/StaleMark'
import { stationTitle } from '#/lib/i18n'
import { cn } from '#/lib/utils'
import type { MapPrices } from '#/hooks/use-map-prices'
import type { Station } from '#/lib/stations'
import { mapPadding, mapStore } from '#/stores/map'
import { locationStore, setFollow } from '#/stores/location'
import { themeStore } from '#/stores/theme'
import type { Bounds } from '#/lib/geo'
import type { MapPalette } from './palette'

import {
  INTERACTIVE_LAYERS,
  ROUTE_SOURCE_ID,
  SOURCE_ID,
  TARGET_SOURCE_ID,
  circleLayer,
  labelLayer,
  pillImageId,
  signSpaceLayer,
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

function addPriceImages(map: MapLibreMap, theme: string, palette: MapPalette) {
  for (const kind of ['low', 'normal'] as const) {
    const id = pillImageId(theme, kind)
    if (map.hasImage(id)) continue
    const pill = drawPill(kind, palette)
    map.addImage(id, pill.data, pill.options)
  }
  if (!map.hasImage('price-sign-space')) {
    map.addImage('price-sign-space', new ImageData(96, 56))
  }
}

export function StationMap({ prices }: { prices: MapPrices }) {
  const { station } = useAppSearch()
  const { trip, pick, sign } = prices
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

  const [palette, setPalette] = useState(readPalette)
  const line = trip.route.data?.line ?? null

  const syncView = (e: { target: MapLibreMap }) => {
    const map = e.target
    const b = map.getBounds()
    mapStore.setState((s) => ({
      ...s,
      bounds: [
        [b.getWest(), b.getSouth()],
        [b.getEast(), b.getNorth()],
      ],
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

  const loadStyle = useCallback((map: MapLibreMap) => {
    const current = themeStore.state.resolved
    const colors = readPalette()
    addPriceImages(map, current, colors)
    styleHighways(map)
    setPalette(colors)
    setPillsFor(current)
  }, [])

  // A theme switch swaps the style, which drops custom images and paint.
  useEffect(() => {
    const map = mapRef.current?.getMap()
    if (!loaded || !map) return
    const reload = () => loadStyle(map)
    map.on('style.load', reload)
    return () => {
      map.off('style.load', reload)
    }
  }, [loaded, loadStyle])

  return (
    <Map
      id={MAP_ID}
      mapLib={maplibregl}
      ref={mapRef}
      initialViewState={{
        bounds: INITIAL_BOUNDS,
        fitBoundsOptions: { padding: mapPadding() },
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
        loadStyle(e.target)
        syncView(e)
        setLoaded(true)
      }}
      onResize={({ target }) => {
        const { clientWidth: width, clientHeight: height } =
          target.getContainer()
        mapStore.setState((s) => ({ ...s, size: { width, height } }))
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
        <Layer {...circleLayer(palette, driving)} />
        <Layer {...selectedLayer(palette, station)} />
        {pillsFor === theme && (
          <Layer
            {...labelLayer(
              palette,
              theme,
              driving,
              sign?.station.id,
              city != null,
            )}
          />
        )}
        {pillsFor === theme && (
          <Layer {...starLayer(palette, theme, driving, sign?.station.id)} />
        )}
        {pillsFor === theme && sign && (
          <Layer {...signSpaceLayer(sign.station.id, driving)} />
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
      {sign && (
        <PriceMarker
          {...sign}
          driving={driving}
          onSelect={() => {
            clickedRef.current = sign.station.id
            setSearch({ station: sign.station.id })
          }}
        />
      )}
      <PlaceMarker />
      {fix && <UserMarker fix={fix} driving={driving} />}
    </Map>
  )
}

/** One tappable sign above the station dot. Other prices share the symbol layer. */
function PriceMarker({
  station,
  price,
  median,
  driving,
  onSelect,
}: {
  station: Station
  price: number
  median?: number | null
  driving: boolean
  onSelect: () => void
}) {
  const stale = useStaleDays(station.id)
  return (
    <Marker
      longitude={station.lng}
      latitude={station.lat}
      anchor="bottom"
      offset={[0, -12]}
    >
      <Button
        type="button"
        variant="ghost"
        onClick={(event) => {
          event.stopPropagation()
          onSelect()
        }}
        className="flex h-auto cursor-pointer border border-foreground p-0 font-sans shadow-sm"
      >
        <span className="sr-only">{stationTitle(station)}</span>
        <PriceSign
          price={price}
          median={median}
          stale={stale != null}
          compact
          className={cn('w-[94px] text-[1.625rem]', driving && 'text-4xl')}
        />
      </Button>
    </Marker>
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
