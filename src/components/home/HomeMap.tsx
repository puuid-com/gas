import { useEffect, useEffectEvent, useState } from 'react'
import Map, { Layer, Marker, Source } from 'react-map-gl/maplibre'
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
import { SHOWN, useCheapest } from '#/hooks/use-cheapest'
import { useWide } from '#/hooks/use-wide'
import { boundsOf } from '#/lib/geo'
import { placeSearch } from '#/lib/map-search'
import { medianGap, tierOf } from '#/lib/pricing'
import { cn } from '#/lib/utils'
import { locationStore } from '#/stores/location'
import { themeStore } from '#/stores/theme'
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
 * The stations listed under it, around where they are. It's a picture: it
 * doesn't move under a finger that scrolls the page, and a tap opens the map.
 * The list says the same, so only those who see it are told about it.
 */
export function HomeMap({ fuel, place, nearMe }: About) {
  const nearby = useCheapest({ fuel, place, nearMe })
  const fix = useSelector(locationStore, (s) => s.fix)
  const theme = useSelector(themeStore, (s) => s.resolved)
  const wide = useWide()
  const navigate = useNavigate()
  const [map, setMap] = useState<MapLibreMap | null>(null)
  const [blank, setBlank] = useState(false)

  const here = nearMe ? fix : null
  const picks =
    nearby?.candidates.slice(0, wide ? SHOWN.wide : SHOWN.phone) ?? []
  const best = picks.at(0)
  const usual = nearby?.range?.median
  const bounds = boundsOf([
    ...(here ? [here] : []),
    ...picks.map((c) => c.station),
  ])

  const frame = useEffectEvent((target: MapLibreMap, duration: number) => {
    if (!bounds) return
    target.fitBounds(bounds, { ...FIT, duration })
  })
  // Other stations to show, not every step they take.
  const shown = picks.map((c) => c.station.id).join()
  useEffect(() => {
    if (map) frame(map, GLIDE_MS)
  }, [map, shown])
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
    <div className="absolute inset-x-0 bottom-0 -z-10 h-76 md:top-0 md:left-[30%] md:h-auto lg:left-[calc(50%-14rem)]">
      <div
        aria-hidden
        className={cn(
          'out-of-the-sky absolute inset-0 transition-opacity duration-300 motion-reduce:transition-none',
          !map && 'opacity-0',
        )}
      >
        <div
          id={CLEAR_ID}
          className="absolute inset-x-11 top-28 bottom-18 md:top-40 md:bottom-16 md:left-[34%] lg:top-44 lg:right-[max(3.5rem,calc(50vw-34.5rem))] lg:left-68"
        />
        <Map
          mapLib={maplibregl}
          initialViewState={{ bounds, fitBoundsOptions: FIT }}
          mapStyle={basemap(theme, getLocale())}
          style={{ position: 'absolute', inset: 0 }}
          attributionControl={false}
          interactive={false}
          interactiveLayerIds={INTERACTIVE_LAYERS}
          cursor="pointer"
          onError={({ error }) => {
            if (error instanceof maplibregl.GPUInitializationError)
              setBlank(true)
            else console.error(error)
          }}
          onLoad={({ target }) => setMap(target)}
          onClick={(e) => {
            const station = stationAt(e)
            const search = station
              ? { station }
              : here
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
              features: picks.map(({ station, price }) =>
                stationFeature(station, price, {
                  tier: usual == null ? -1 : tierOf(medianGap(price, usual)),
                  star: false,
                  dim: false,
                }),
              ),
            }}
          >
            <Layer {...circleLayer(palette, false)} />
            <Layer
              {...labelLayer(palette, theme, {
                driving: false,
                signId: best.station.id,
                everyZoom: true,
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
              tabIndex={-1}
              onClick={(event) => event.stopPropagation()}
              className="flex flex-col items-center"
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
      {map && (
        <MapCredits className="absolute right-2 bottom-12 md:right-3 md:bottom-3" />
      )}
    </div>
  )
}
