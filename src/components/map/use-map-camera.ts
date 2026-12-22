import { useEffect, useRef, useState } from 'react'
import { useSelector } from '@tanstack/react-store'
import type { Map as MapLibreMap } from 'maplibre-gl'

import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useMapPlace, useStations } from '#/hooks/use-stations'
import {
  angleDiff,
  around,
  bearingDeg,
  distanceKm,
  fitView,
  inBounds,
} from '#/lib/geo'
import { nearKm } from '#/lib/pricing'
import { locationStore } from '#/stores/location'
import {
  BAR_ID,
  FRAME_ID,
  KEY_HEIGHT,
  QUEBEC_BOUNDS,
  SHEET_ID,
  expectView,
  mapInsets,
  mapPadding,
  mapStore,
} from '#/stores/map'
import type { Bounds, LngLat, RouteLine } from '#/lib/geo'
import type { MapPlace } from '#/hooks/use-stations'
import type { AppSearch } from '#/lib/map-search'
import type { Station } from '#/lib/stations'
import type { Fix } from '#/stores/location'
import type { Camera } from '#/stores/map'

const GLIDE_MS = 700

/** How close the map goes: to a station, a town, or anything else. */
const ZOOM = { station: 13.5, place: 13, any: 14 }
/** Far enough in to tell a station from its neighbours. */
const CLEAR_ZOOM = 11

const at = ({ lng, lat }: LngLat): Bounds => [
  [lng, lat],
  [lng, lat],
]

function frame(
  map: MapLibreMap,
  bounds: Bounds,
  maxZoom = ZOOM.any,
  padding = mapPadding(),
) {
  map.fitBounds(bounds, { padding, maxZoom, duration: GLIDE_MS })
}

/** A route runs edge to edge: its ends stay clear of the map's key. */
const routePadding = () => mapPadding(KEY_HEIGHT)

function cameraOf(map: MapLibreMap): Camera {
  const { lng, lat } = map.getCenter()
  return { center: [lng, lat], zoom: map.getZoom() }
}

/** The part of the map in plain view, with room for the prices on it. */
export function visibleBounds(map: MapLibreMap): Bounds {
  const { clientWidth: width, clientHeight: height } = map.getContainer()
  const { top, bottom, left, right } = mapPadding()
  const northWest = map.unproject([left, top])
  const southEast = map.unproject([width - right, height - bottom])
  return [
    [northWest.lng, southEast.lat],
    [southEast.lng, northWest.lat],
  ]
}

/** Already there to see, close enough to tell from its neighbours. */
const inPlainView = (map: MapLibreMap, station: LngLat) =>
  map.getZoom() >= CLEAR_ZOOM && inBounds(station, visibleBounds(map))

/** What the address asks the map to show. */
const pageOf = ({ station, to, from, city, region }: AppSearch) =>
  [station, to, from, city, region].join('|')

interface Aim {
  search: AppSearch
  station?: Station
  line: RouteLine | null
  place: MapPlace | null
  stations: ReadonlyArray<Station>
}

/** What the page is about, for the map to open on. */
function useAim(line: RouteLine | null): Aim {
  const search = useAppSearch()
  const { byId, stations } = useStations()
  const place = useMapPlace()
  const station = search.station ? byId.get(search.station) : undefined
  return { search, station, line, place, stations }
}

/**
 * What the map opens on: what the address names, else where it was sent before
 * it was there, else around the user. Null until we know where they are.
 */
function openingOn({ search, station, line, place, stations }: Aim) {
  if (station) return { bounds: at(station), maxZoom: ZOOM.station }
  if (line) return { bounds: line.bounds, maxZoom: ZOOM.any }
  if (place) return { bounds: place.bounds, maxZoom: ZOOM.place }
  if (search.station || search.to) return null
  const { target } = mapStore.state
  const { fix } = locationStore.state
  return (
    target ??
    (fix && {
      bounds: around(fix, nearKm(stations, fix)),
      maxZoom: ZOOM.any,
    })
  )
}

const ALL_OF_QUEBEC = { bounds: QUEBEC_BOUNDS, maxZoom: ZOOM.any }

/** The map opens the way it was left, unless the page is about elsewhere. */
function openingView(aim: Aim) {
  const { search, line, place } = aim
  const { left } = mapStore.state
  const aimless = !search.station && !search.to && !place
  if (left && (left.page === pageOf(search) || aimless)) {
    const [longitude, latitude] = left.camera.center
    return {
      settled: true,
      initial: { longitude, latitude, zoom: left.camera.zoom },
    }
  }
  const on = openingOn(aim)
  const { bounds, maxZoom } = on ?? ALL_OF_QUEBEC
  return {
    settled: on != null || !aimless,
    initial: {
      bounds,
      fitBoundsOptions: {
        maxZoom,
        // Read when the map is made: by then the page around it exists.
        get padding() {
          return bounds === line?.bounds ? routePadding() : mapPadding()
        },
      },
    },
  }
}

/** Worked out once: from then on, the map is moved rather than reopened. */
export function useOpeningView(line: RouteLine | null) {
  const aim = useAim(line)
  const [view] = useState(() => openingView(aim))
  return view
}

/**
 * The map is most of the page's weight. Until it is there, the list is about
 * what it will open on.
 */
export function useExpectedView() {
  const aim = useAim(null)
  const target = useSelector(mapStore, (s) => s.target)
  const fix = useSelector(locationStore, (s) => s.fix)
  const tried = useSelector(locationStore, (s) => s.tried)
  useEffect(() => {
    // About to open around the user: don't flash the whole province first.
    if (!tried) return
    const box = document.getElementById(FRAME_ID)
    if (!box) return
    const { bounds, maxZoom } = openingOn(aim) ?? ALL_OF_QUEBEC
    const { top, bottom, left, right } = mapPadding()
    expectView(
      fitView(bounds, {
        width: box.clientWidth - left - right,
        height: box.clientHeight - top - bottom,
        maxZoom,
      }),
    )
  }, [aim, target, fix, tried])
}

/**
 * Move the map to whatever was just chosen: a place, an address, a trip or a
 * station. Closing a station goes back to the view it was picked from.
 */
export function useFraming({
  map,
  line,
  settled: openedOnSomething,
}: {
  map: MapLibreMap | null
  line: RouteLine | null
  settled: boolean
}) {
  const search = useAppSearch()
  const setSearch = useSetSearch()
  const { byId, stations } = useStations()
  const place = useMapPlace()
  const target = useSelector(mapStore, (s) => s.target)
  const fix = useSelector(locationStore, (s) => s.fix)
  const station = search.station ? byId.get(search.station) : undefined
  const page = pageOf(search)

  const seen = useRef({ target, station: station?.id, place: place?.id, line })
  const settled = useRef(openedOnSomething)
  /** The view a station was opened from, until the map is moved by hand. */
  const back = useRef<Camera | null>(null)

  useEffect(() => {
    if (!map) return
    const before = seen.current
    seen.current = { target, station: station?.id, place: place?.id, line }
    // Drive mode keeps the car in view; the card shows the station.
    const { driving, follow } = locationStore.state
    if (driving && follow) return

    const go: typeof frame = (...to) => {
      settled.current = true
      back.current = null
      frame(...to)
    }
    if (target && target !== before.target)
      go(map, target.bounds, target.maxZoom)
    else if (station && station.id !== before.station) {
      settled.current = true
      if (inPlainView(map, station)) return
      back.current = back.current ?? cameraOf(map)
      frame(map, at(station), Math.max(map.getZoom(), ZOOM.station))
    } else if (place && place.id !== before.place)
      go(map, place.bounds, ZOOM.place)
    else if (line && line !== before.line && !station)
      go(map, line.bounds, ZOOM.any, routePadding())
    else if (!station && before.station && back.current) {
      map.easeTo({ ...back.current, duration: GLIDE_MS })
      back.current = null
    }
  }, [map, target, station, place, line])

  // Around the user, as soon as we know where that is, unless they are
  // already looking somewhere.
  useEffect(() => {
    if (!map || !fix || settled.current) return
    settled.current = true
    if (!locationStore.state.driving)
      frame(map, around(fix, nearKm(stations, fix)))
  }, [map, fix, stations])

  // Leave the map the way it is for the next visit.
  useEffect(() => {
    if (!map) return
    return () => {
      const left = map.isMoving() ? null : { camera: cameraOf(map), page }
      mapStore.setState((s) => ({ ...s, left }))
    }
  }, [map, page])

  return {
    /** Moved by hand, the map is no longer about the town it was on. */
    onHandMove() {
      settled.current = true
      back.current = null
      if (search.city || search.region)
        void setSearch({ city: undefined, region: undefined })
    },
    /** Looking around from here: closing a station stays. */
    stayHere() {
      back.current = null
    },
    /** On its way to a station and back, the list it was picked from holds. */
    isAway: () => back.current != null,
  }
}

/** Drive mode tilts the map so more of the road ahead fits on screen. */
const DRIVE_PITCH = 45
const DRIVE_ZOOM = { min: 5, max: 15.5, idle: 13 }

/** Looking ahead matters more than behind: keep the car low in the frame. */
function drivePadding(height: number) {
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
  bearing: number,
) {
  if (!target) return DRIVE_ZOOM.idle
  const pad = drivePadding(height)
  const carY = pad.top + (height - pad.top - pad.bottom) / 2
  // Room around the car, less what a price sign needs to stay on screen.
  const ahead = Math.max(60, carY - mapPadding().top - 64)
  const behind = Math.max(60, height - pad.bottom - carY)
  const side = Math.max(32, (width - pad.left - pad.right) / 2 - 40)

  const metres = distanceKm(fix, target) * 1000
  // Fit the actual direction of the stop, including before a GPS heading is known.
  const off = (angleDiff(bearing, bearingDeg(fix, target)) * Math.PI) / 180
  const metresPerPx = Math.max(
    (metres * Math.cos(off)) / ahead,
    (metres * -Math.cos(off)) / behind,
    (metres * Math.sin(off)) / side,
  )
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

/** Drive mode's camera: on the car, and back to a flat map afterwards. */
export function useDriveCamera(
  map: MapLibreMap | null,
  /** The recommended station, kept in view. */
  pick: LngLat | null,
) {
  const fix = useSelector(locationStore, (s) => s.fix)
  const driving = useSelector(locationStore, (s) => s.driving)
  const follow = useSelector(locationStore, (s) => s.follow)
  const room = useRoom(driving)
  const following = useRef(false)
  const lastFix = useRef(0)
  const pickLng = pick?.lng
  const pickLat = pick?.lat

  // Heading-up and tilted once moving, the car low in the frame, zoomed so
  // the recommended station is in view.
  useEffect(() => {
    const tracking = map != null && driving && follow && fix != null
    const started = tracking && !following.current
    following.current = tracking
    if (!tracking) return
    const target =
      pickLng != null && pickLat != null ? { lng: pickLng, lat: pickLat } : null
    const container = map.getContainer()
    // Glide for as long as fixes are apart, so the map turns and rolls
    // continuously instead of lurching to each new position and waiting.
    const gap = fix.ts - lastFix.current
    lastFix.current = fix.ts
    const glide = gap > 0 ? Math.min(2500, Math.max(600, gap)) : 1000
    const bearing = fix.heading ?? map.getBearing()
    map.easeTo({
      center: [fix.lng, fix.lat],
      zoom: driveZoom(container, fix, target, bearing),
      bearing,
      pitch: fix.heading == null ? 0 : DRIVE_PITCH,
      padding: drivePadding(container.clientHeight),
      essential: true,
      ...(started ? { duration: 1200 } : { duration: glide, easing: linear }),
    })
  }, [map, driving, follow, fix, pickLng, pickLat, room])

  // Back to a flat, north-up map, centred again, when leaving drive mode.
  const drove = useRef(false)
  useEffect(() => {
    if (map && drove.current && !driving)
      map.easeTo({
        bearing: 0,
        pitch: 0,
        padding: { top: 0, bottom: 0, left: 0, right: 0 },
        duration: 600,
      })
    drove.current = driving
  }, [map, driving])
}

/** Changes whenever the card over the map does, which moves the car. */
function useRoom(watching: boolean) {
  const [room, setRoom] = useState('')
  useEffect(() => {
    if (!watching) return
    const observer = new ResizeObserver(() =>
      setRoom(Object.values(mapInsets()).join()),
    )
    for (const id of [FRAME_ID, BAR_ID, SHEET_ID]) {
      const element = document.getElementById(id)
      if (element) observer.observe(element)
    }
    return () => observer.disconnect()
  }, [watching])
  return room
}
