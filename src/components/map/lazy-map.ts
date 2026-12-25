import { lazy } from 'react'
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

/** The one on the front page, which says it all without it. */
export const HomeMap = lazy(() =>
  loadHomeMap().then(
    (module) => ({ default: module.HomeMap }),
    () => ({ default: () => null }),
  ),
)

export function preloadHomeMap() {
  loadHomeMap().catch(() => {})
  preloadWorker()
}
