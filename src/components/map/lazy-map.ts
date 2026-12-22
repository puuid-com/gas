import { lazyRouteComponent } from '@tanstack/react-router'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'

/** Most of the page's weight: nothing else on it waits for the map. */
export const StationMap = lazyRouteComponent(
  () => import('./StationMap'),
  'StationMap',
)

/** Fetch it while the page is still on its way. */
export function preloadMap() {
  if (!StationMap.preload) return
  void StationMap.preload()
  // Half of it is only asked for once the other half runs.
  void fetch(workerUrl, { priority: 'low' }).catch(() => {})
}
