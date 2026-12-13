import { useEffect, useRef } from 'react'
import { useSelector } from '@tanstack/react-store'
import type { RefObject } from 'react'
import type { MapRef } from 'react-map-gl/maplibre'

import { useAppSearch } from '#/hooks/use-app-search'
import { useCity, useFuelStats, useStations } from '#/hooks/use-stations'
import { angleDiff, bearingDeg, distanceKm } from '#/lib/geo'
import { locationStore } from '#/stores/location'
import { mapPadding, mapStore } from '#/stores/map'
import type { City } from '#/lib/cities'
import type { LngLat, RouteLine } from '#/lib/geo'
import type { Fix } from '#/stores/location'

/** Drive mode tilts the map so more of the road ahead fits on screen. */
const DRIVE_PITCH = 45
const DRIVE_ZOOM = { min: 9.5, max: 15.5, idle: 13 }

type Padding = ReturnType<typeof mapPadding>

/** Looking ahead matters more than behind: keep the car low in the frame. */
function drivePadding(height: number): Padding {
  const base = mapPadding()
  const free = Math.max(0, height - base.top - base.bottom)
  return { ...base, top: base.top + free / 2 }
}

/**
 * The closest zoom that still shows both the car and `target`, so the map
 * always answers "where is it" without a pinch. Stepped, so it doesn't creep.
 */
function driveZoom(
  { clientWidth: width, clientHeight: height }: HTMLElement,
  fix: Fix,
  target: LngLat | null,
) {
  if (!target) return DRIVE_ZOOM.idle
  const pad = drivePadding(height)
  const carY = pad.top + (height - pad.top - pad.bottom) / 2
  // Room around the car, less what a price pill needs to stay on screen.
  const ahead = Math.max(60, carY - mapPadding().top - 64)
  const behind = Math.max(60, height - pad.bottom - carY)
  const side = Math.max(60, (width - pad.left - pad.right) / 2 - 40)

  const metres = distanceKm(fix, target) * 1000
  let metresPerPx: number
  if (fix.heading == null) {
    // North-up: the station could be anywhere around the car.
    metresPerPx = metres / Math.min(ahead, behind, side)
  } else {
    const off =
      (angleDiff(fix.heading, bearingDeg(fix, target)) * Math.PI) / 180
    metresPerPx = Math.max(
      (metres * Math.cos(off)) / ahead,
      (metres * -Math.cos(off)) / behind,
      (metres * Math.sin(off)) / side,
    )
  }
  // MapLibre's zoom 0 fits the world in 512 px.
  const zoom = Math.log2(
    (78271.517 * Math.cos((fix.lat * Math.PI) / 180)) /
      Math.max(metresPerPx, 0.01),
  )
  return Math.min(
    DRIVE_ZOOM.max,
    Math.max(DRIVE_ZOOM.min, Math.floor(zoom * 4) / 4),
  )
}

const linear = (t: number) => t

export function frameCity(map: Pick<MapRef, 'fitBounds'>, city: City) {
  map.fitBounds(city.bounds, {
    padding: mapPadding(),
    maxZoom: 13,
    duration: 900,
  })
}

/** Move the map to whatever was just chosen: a station, region, city or trip. */
export function useFraming({
  mapRef,
  clickedRef,
  loaded,
  line,
}: {
  mapRef: RefObject<MapRef | null>
  /** The last station tapped on the map itself, which needs no move. */
  clickedRef: RefObject<string | undefined>
  loaded: boolean
  line: RouteLine | null
}) {
  const { byId } = useStations()
  const { station } = useAppSearch()

  // Fly to a station picked outside the map (list, nearby card, deep link).
  useEffect(() => {
    const map = mapRef.current
    const target = station ? byId.get(station) : undefined
    if (!loaded || !map || !target || clickedRef.current === station) return
    // Drive mode's camera stays on the car; the card shows the station.
    if (locationStore.state.driving && locationStore.state.follow) return
    map.flyTo({
      center: [target.lng, target.lat],
      zoom: Math.max(map.getZoom(), 13),
      padding: mapPadding(),
      duration: 900,
    })
  }, [mapRef, clickedRef, loaded, station, byId])

  // Frame a new route, unless drive mode is following the user.
  useEffect(() => {
    const map = mapRef.current
    if (!loaded || !map || !line || locationStore.state.follow) return
    map.fitBounds(line.bounds, {
      padding: mapPadding(),
      maxZoom: 14,
      duration: 900,
    })
  }, [mapRef, loaded, line])

  useRegionFraming(mapRef, loaded)
  useCityFraming(mapRef, loaded)
}

function useRegionFraming(mapRef: RefObject<MapRef | null>, loaded: boolean) {
  const { fuel, region } = useAppSearch()
  const stats = useFuelStats(fuel)
  const framedRef = useRef<string | undefined>(undefined)
  useEffect(() => {
    const map = mapRef.current
    // Fuels and fresh prices change the stats; move only for another region.
    if (!loaded || !map || framedRef.current === region) return
    framedRef.current = region
    const bounds = region ? stats.byRegion.get(region)?.bounds : undefined
    if (!bounds) return
    map.fitBounds(bounds, { padding: mapPadding(), maxZoom: 12, duration: 900 })
  }, [mapRef, loaded, region, stats])
}

function useCityFraming(mapRef: RefObject<MapRef | null>, loaded: boolean) {
  const { station } = useAppSearch()
  const city = useCity()
  const framedRef = useRef<string | null>(null)
  useEffect(() => {
    const map = mapRef.current
    const id = city?.id ?? null
    // Fresh prices rebuild the city; move only when it is another one.
    if (!loaded || !map || framedRef.current === id) return
    framedRef.current = id
    // A link can also open one of its stations, which the map goes to instead.
    if (city && !station) frameCity(map, city)
  }, [mapRef, loaded, city, station])
}

/** Drive mode's camera: on the car, and back to a flat map afterwards. */
export function useDriveCamera({
  mapRef,
  loaded,
  pick,
}: {
  mapRef: RefObject<MapRef | null>
  loaded: boolean
  /** The recommended station, kept in view. */
  pick: LngLat | null
}) {
  const fix = useSelector(locationStore, (s) => s.fix)
  const driving = useSelector(locationStore, (s) => s.driving)
  const follow = useSelector(locationStore, (s) => s.follow)
  // The card resizing (collapsed, expanded, a station opened) moves the car.
  const insetBottom = useSelector(mapStore, (s) => s.insets.bottom)
  const followingRef = useRef(false)
  const lastFixRef = useRef(0)
  const pickLng = pick?.lng
  const pickLat = pick?.lat

  // Drive mode: heading-up and tilted once moving, the car low in the frame,
  // zoomed so the recommended station is in view.
  useEffect(() => {
    const map = mapRef.current
    const tracking = loaded && driving && follow && fix != null
    const started = tracking && !followingRef.current
    followingRef.current = tracking
    if (!map || !tracking) return
    const target =
      pickLng != null && pickLat != null ? { lng: pickLng, lat: pickLat } : null
    const container = map.getContainer()
    // Glide for as long as fixes are apart, so the map turns and rolls
    // continuously instead of lurching to each new position and waiting.
    const gap = fix.ts - lastFixRef.current
    lastFixRef.current = fix.ts
    const glide = gap > 0 ? Math.min(2500, Math.max(600, gap)) : 1000
    map.easeTo({
      center: [fix.lng, fix.lat],
      zoom: driveZoom(container, fix, target),
      bearing: fix.heading ?? map.getBearing(),
      pitch: fix.heading == null ? 0 : DRIVE_PITCH,
      padding: drivePadding(container.clientHeight),
      essential: true,
      ...(started ? { duration: 1200 } : { duration: glide, easing: linear }),
    })
  }, [mapRef, loaded, driving, follow, fix, pickLng, pickLat, insetBottom])

  useDriveReset(mapRef, loaded, driving)
}

function useDriveReset(
  mapRef: RefObject<MapRef | null>,
  loaded: boolean,
  driving: boolean,
) {
  // The credit stays behind its (i) while driving; the road needs the room.
  useEffect(() => {
    if (!loaded || !driving) return
    const credit = mapRef.current
      ?.getContainer()
      .querySelector('.maplibregl-ctrl-attrib')
    credit?.classList.remove('maplibregl-compact-show')
    credit?.removeAttribute('open')
  }, [mapRef, loaded, driving])

  // Back to a flat, north-up map when leaving drive mode.
  useEffect(() => {
    const map = mapRef.current
    if (
      loaded &&
      map &&
      !driving &&
      (map.getBearing() !== 0 || map.getPitch() !== 0)
    ) {
      map.easeTo({ bearing: 0, pitch: 0, duration: 600 })
    }
  }, [mapRef, loaded, driving])
}
