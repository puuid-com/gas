import { lazyRouteComponent } from '@tanstack/react-router'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

/** Most of the page's weight: nothing else on it waits for the map. */
export const StationMap = lazyRouteComponent(
  () => import('./StationMap'),
  'StationMap',
)

/** Half of the map is only asked for once the other half runs. */
const preloadWorker = () =>
  void fetch(workerUrl, { priority: 'low' }).catch(() => {})

/** Fetch it while the page is still on its way. */
export function preloadMap() {
  if (!StationMap.preload) return
  void StationMap.preload()
  preloadWorker()
}

const loadHomeMap = () => import('#/components/home/HomeMap')

/**
 * The one on the front page. After a release its file may be gone, and the page
 * reloads once to get the new one. Without a connection it would only lose what
 * it shows, so it stays as it is, without its map.
 */
export const HomeMap = lazyRouteComponent(
  () =>
    loadHomeMap().catch((error: unknown) => {
      if (navigator.onLine) throw error
      return { HomeMap: () => null }
    }),
  'HomeMap',
)

export function preloadHomeMap() {
  loadHomeMap().catch(() => {})
  preloadWorker()
}
