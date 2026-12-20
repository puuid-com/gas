import { createStore } from '@tanstack/react-store'
import type { Bounds, LngLat } from '#/lib/geo'

/** A place found through the search bar, pinned on the map. */
export interface PinnedPlace extends LngLat {
  name: string
  /** Street or town, as the search listed it. */
  detail: string
}

export const MAP_ID = 'main'

const PANEL_KEY = 'plein:panel'

// Match the stored desktop layout before React can read the map store.
export const panelScript = `try{if(localStorage.getItem('${PANEL_KEY}')==='0')document.documentElement.classList.add('panel-closed')}catch{}`

// Read up front so the first camera fit already knows how much map is free.
function storedPanelOpen() {
  try {
    return localStorage.getItem(PANEL_KEY) !== '0'
  } catch {
    // No storage (server render, private mode): open is the default.
    return true
  }
}

export const mapStore = createStore<{
  /** Visible map area, updated on move end; drives "cheapest in view". */
  bounds: Bounds | null
  /** The drive camera uses the space left after the controls resize. */
  size: { width: number; height: number }
  /** Wide screens: whether the station panel is open. */
  panelOpen: boolean
  place: PinnedPlace | null
}>({
  bounds: null,
  size: { width: 0, height: 0 },
  panelOpen: storedPanelOpen(),
  place: null,
})

/** The map has its own viewport. Leave room for the price above each pin. */
export function mapPadding() {
  return { top: 56, bottom: 32, left: 36, right: 36 }
}

export function setPanelOpen(panelOpen: boolean) {
  try {
    localStorage.setItem(PANEL_KEY, panelOpen ? '1' : '0')
  } catch {
    // Ignore blocked storage.
  }
  mapStore.setState((s) => ({ ...s, panelOpen }))
}

export function setPlace(place: PinnedPlace | null) {
  mapStore.setState((s) => ({ ...s, place }))
}
