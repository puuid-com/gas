import { createStore } from '@tanstack/react-store'
import type { Bounds } from '#/lib/geo'
import type { Place } from '#/lib/places'

export interface Camera {
  center: [number, number]
  zoom: number
}

export const MAP_ID = 'main'
/** The map's frame, and what phones draw over its top and bottom edges. */
export const FRAME_ID = 'map-frame'
export const BAR_ID = 'map-bar'
export const SHEET_ID = 'map-sheet'
/** The stations of the list that fit on the sheet. */
export const SHEET_ROWS = 3

/** Southern Quebec, where nearly every station is. */
export const QUEBEC_BOUNDS: Bounds = [
  [-79.6, 45.0],
  [-64.2, 49.2],
]

export const mapStore = createStore<{
  /**
   * The part of the map in plain view, which the list is about. Until the map
   * is there to tell, what it will open on.
   */
  bounds: Bounds | null
  /** The map is there and told. */
  told: boolean
  /** Where to take the map; a new object each time it is asked to move. */
  target: { bounds: Bounds; maxZoom: number } | null
  /** How the map was left, and what the page was showing, to come back to. */
  left: { camera: Camera; page: string } | null
  /** An address found through the search, pinned on the map. */
  place: Place | null
  /** Only stations with these words in their name or address: "costco". */
  words: string
  /** The station under the pointer in a list, ringed on the map. */
  pointed: string | null
}>({
  bounds: null,
  told: false,
  target: null,
  left: null,
  place: null,
  words: '',
  pointed: null,
})

export function moveMap(bounds: Bounds, maxZoom = 14) {
  mapStore.setState((s) => ({ ...s, target: { bounds, maxZoom } }))
}

/** Open the map on this view, however it was left. */
export function openMapOn(bounds: Bounds, maxZoom: number) {
  mapStore.setState((s) => ({ ...s, left: null, target: { bounds, maxZoom } }))
}

/** What the map was searched for, besides the towns and regions in its URL. */
export function setFound({
  place = null,
  words = '',
}: {
  place?: Place | null
  words?: string
}) {
  mapStore.setState((s) => ({ ...s, place, words }))
}

/** This much of the map's size is the same view: a rounding, a nudge. */
const SAME_VIEW = 0.01

const sameView = ([[w, s], [e, n]]: Bounds, [[w2, s2], [e2, n2]]: Bounds) =>
  Math.max(Math.abs(w - w2), Math.abs(e - e2)) < (e - w) * SAME_VIEW &&
  Math.max(Math.abs(s - s2), Math.abs(n - n2)) < (n - s) * SAME_VIEW

function lookAt(next: Bounds, told: boolean) {
  mapStore.setState((s) => {
    // Back on the same view, the list stays as it was.
    const same = s.bounds != null && sameView(s.bounds, next)
    return { ...s, told, bounds: same ? s.bounds : next }
  })
}

/** What the map shows now. */
export const setInView = (bounds: Bounds) => lookAt(bounds, true)

/** What the map will open on, so the list doesn't have to wait for it. */
export function expectView(bounds: Bounds) {
  if (!mapStore.state.told) lookAt(bounds, false)
}

export function setPointed(pointed: string | null) {
  mapStore.setState((s) => ({ ...s, pointed }))
}

/** How much of the map's top and bottom is covered, in pixels. */
export function mapInsets() {
  const rect = (id: string) =>
    document.getElementById(id)?.getBoundingClientRect()
  const [frame, bar, sheet] = [FRAME_ID, BAR_ID, SHEET_ID].map(rect)
  const over = (r: DOMRect | undefined) =>
    frame && r && r.height > 0 && r.right > frame.left && r.left < frame.right
  return {
    height: frame?.height ?? 0,
    top: over(bar) ? Math.max(0, bar!.bottom - frame!.top) : 0,
    bottom: over(sheet) ? Math.max(0, frame!.bottom - sheet!.top) : 0,
  }
}

/** Kept free for the map itself, however much is over it. */
const ROOM = 140
/** What the map's key takes up at its foot. */
export const KEY_HEIGHT = 80

/** Room left around what the map is moved to, and for the prices over it. */
export function mapPadding(foot = 24) {
  const insets = mapInsets()
  const [top, bottom] = [insets.top + 64, insets.bottom + foot]
  const fit = Math.min(1, Math.max(0, insets.height - ROOM) / (top + bottom))
  return { top: top * fit, bottom: bottom * fit, left: 40, right: 40 }
}
