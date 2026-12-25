import { useEffect, useEffectEvent, useState } from 'react'
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre'
import { IconCurrentLocation } from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { Link, useNavigate } from '@tanstack/react-router'
import type { Map as MapLibreMap } from 'maplibre-gl'

import { basemap } from '#/components/map/basemap'
import {
  INTERACTIVE_LAYERS,
  SOURCE_ID,
  circleLayer,
  labelLayer,
  signSpaceLayer,
} from '#/components/map/layers'
import { MapCredits } from '#/components/map/MapCredits'
import { MapImages } from '#/components/map/MapImages'
import { maplibregl } from '#/components/map/maplibre'
import { paletteOf } from '#/components/map/palette'
import { PriceSign } from '#/components/map/PriceSign'
import { stationAt } from '#/components/map/station-at'
import { stationFeature } from '#/components/map/use-station-features'
import { UserMarker } from '#/components/map/UserMarker'
import { ZoomButtons } from '#/components/map/ZoomButtons'
import { Button } from '#/components/ui/button'
import { SHOWN, useCheapest } from '#/hooks/use-cheapest'
import { useStaleStations } from '#/hooks/use-stale'
import { useStationFeed } from '#/hooks/use-stations'
import { useWide } from '#/hooks/use-wide'
import { boundsOf } from '#/lib/geo'
import { placeSearch } from '#/lib/map-search'
import { medianGap, tierOf } from '#/lib/pricing'
import { cn } from '#/lib/utils'
import { locationStore } from '#/stores/location'
import { openMapOn } from '#/stores/map'
import { themeStore } from '#/stores/theme'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { About } from '#/hooks/use-cheapest'

const GLIDE_MS = 700
/** The part of the map with nothing over it, laid out with the page. */
const CLEAR_ID = 'home-map-clear'

const FIT = {
  /** Close enough to know the streets, far enough to know the town. */
  maxZoom: 13.5,
  /** Read as the map is framed: by then the page around it exists. */
  get padding() {
    const clear = document.getElementById(CLEAR_ID)
    if (!clear?.parentElement) return 0
    const inner = clear.getBoundingClientRect()
    const outer = clear.parentElement.getBoundingClientRect()
    return {
      top: inner.top - outer.top,
      bottom: outer.bottom - inner.bottom,
      left: inner.left - outer.left,
      right: outer.right - inner.right,
    }
  },
}

/**
 * The stations listed under it, around where they are, and all the others once
 * it is moved. Scrolling the page goes over it: a mouse drags it, two fingers
 * move it, and a tap opens the map.
 */
export function HomeMap({ fuel, place, nearMe }: About) {
  const nearby = useCheapest({ fuel, place, nearMe })
  const { data } = useStationFeed()
  const stale = useStaleStations()
  const fix = useSelector(locationStore, (s) => s.fix)
  const theme = useSelector(themeStore, (s) => s.resolved)
  const wide = useWide()
  const navigate = useNavigate()
  const [map, setMap] = useState<MapLibreMap | null>(null)
  const [hovering, setHovering] = useState(false)
  const [blank, setBlank] = useState(false)

  // What it was about when it was moved by hand: about elsewhere, it goes there.
  const about = [nearMe, place?.city, place?.region].join()
  const [movedFrom, setMovedFrom] = useState<string | null>(null)
  const moved = movedFrom === about

  const here = nearMe ? fix : null
  const picks =
    nearby?.candidates.slice(0, wide ? SHOWN.wide : SHOWN.phone) ?? []
  const best = picks.at(0)
  const usual = nearby?.range?.median
  const listed = picks.map((c) => c.station)
  const listedIds = new Set(listed.map((s) => s.id))
  // Clear until they look around, then everywhere they may go.
  const stations = (moved && data?.stations) || listed
  const bounds = boundsOf([...(here ? [here] : []), ...listed])

  const frame = useEffectEvent((target: MapLibreMap, duration: number) => {
    if (!bounds || moved) return
    target.fitBounds(bounds, { ...FIT, duration })
  })
  // Other stations to show, or back to them: not every step they take.
  const shown = listed.map((s) => s.id).join()
  useEffect(() => {
    if (map) frame(map, GLIDE_MS)
  }, [map, shown, moved])
  useEffect(() => {
    const onResize = () => map && frame(map, 0)
    map?.on('resize', onResize)
    return () => {
      map?.off('resize', onResize)
    }
  }, [map])

  if (blank || !best || !bounds) return null
  const palette = paletteOf(theme)
  return (
    <div className="absolute inset-x-0 bottom-0 -z-10 h-88 md:top-0 md:left-[30%] md:h-auto lg:left-[calc(50%-17rem)]">
      <div
        className={cn(
          'absolute inset-0 transition-opacity duration-300 [--fade-from:0rem] [--fade-over:20rem] [--fade-to:to_right] motion-reduce:transition-none md:out-of-the-sky lg:[--fade-over:33rem]',
          !map && 'opacity-0',
        )}
      >
        <div className="out-of-the-sky absolute inset-0 [--fade-from:1rem] [--fade-over:8rem] [--fade-to:to_bottom] md:[--fade-from:1.5rem] md:[--fade-over:7rem]">
          <div
            id={CLEAR_ID}
            className="absolute inset-x-11 top-40 bottom-18 md:top-40 md:bottom-16 md:left-[42%] lg:top-44 lg:right-[max(5rem,calc(50vw-34.5rem))] lg:left-100"
          />
          <Map
            mapLib={maplibregl}
            initialViewState={{ bounds, fitBoundsOptions: FIT }}
            mapStyle={basemap(theme, getLocale())}
            style={{ position: 'absolute', inset: 0 }}
            attributionControl={false}
            locale={{ 'Map.Title': m.view_map() }}
            cooperativeGestures
            // A click opens the map.
            doubleClickZoom={false}
            dragRotate={false}
            pitchWithRotate={false}
            touchPitch={false}
            interactiveLayerIds={INTERACTIVE_LAYERS}
            cursor={hovering ? 'pointer' : undefined}
            onMouseEnter={() => setHovering(true)}
            onMouseLeave={() => setHovering(false)}
            onMoveStart={(e) => {
              if (e.originalEvent) setMovedFrom(about)
            }}
            onError={({ error }) => {
              if (error instanceof maplibregl.GPUInitializationError)
                setBlank(true)
              else console.error(error)
            }}
            onLoad={({ target }) => {
              target.touchZoomRotate.disableRotation()
              setMap(target)
            }}
            onClick={(e) => {
              const station = stationAt(e)
              if (!station && moved) {
                const [west, south, east, north] = e.target
                  .getBounds()
                  .toArray()
                  .flat()
                openMapOn(
                  [
                    [west, south],
                    [east, north],
                  ],
                  e.target.getZoom(),
                )
              }
              const search = station
                ? { station }
                : here || moved
                  ? {}
                  : placeSearch(place)
              void navigate({ to: '/map', search: { fuel, ...search } })
            }}
          >
            <MapImages />
            <Source
              id={SOURCE_ID}
              type="geojson"
              data={{
                type: 'FeatureCollection',
                features: stations.map((station) => {
                  const price = station.prices[fuel]
                  return stationFeature(station, price, {
                    tier:
                      price == null || usual == null || station.id in stale
                        ? -1
                        : tierOf(medianGap(price, usual)),
                    star: listedIds.has(station.id),
                    dim: false,
                  })
                }),
              }}
            >
              <Layer {...circleLayer(palette, false)} />
              <Layer
                {...labelLayer(palette, theme, {
                  driving: false,
                  signId: best.station.id,
                  everyZoom: false,
                })}
              />
              <Layer {...signSpaceLayer(best.station.id, false)} />
            </Source>
            <Marker
              longitude={best.station.lng}
              latitude={best.station.lat}
              anchor="bottom"
              offset={[0, -6]}
              style={{ zIndex: 2 }}
            >
              <Link
                to="/map"
                search={{ fuel, station: best.station.id }}
                onClick={(event) => event.stopPropagation()}
                draggable={false}
                className="group flex flex-col items-center outline-none"
              >
                <PriceSign
                  station={best.station}
                  price={best.price}
                  className="max-md:px-2 max-md:py-1 max-md:text-2xl"
                />
              </Link>
            </Marker>
            {here && <UserMarker fix={here} driving={false} />}
          </Map>
        </div>
      </div>
      {map && (
        <div className="absolute right-2 bottom-12 grid justify-items-end gap-2 md:right-3 md:bottom-3">
          <ZoomButtons map={map} />
          {moved && (
            <Button
              variant="secondary"
              className="h-11 bg-card shadow-float max-md:w-11"
              onClick={() => setMovedFrom(null)}
            >
              <IconCurrentLocation aria-hidden className="size-5" />
              <span className="max-md:sr-only">{m.recenter()}</span>
            </Button>
          )}
          <MapCredits />
        </div>
      )}
    </div>
  )
}
