import * as maplibregl from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'
import 'maplibre-gl/dist/maplibre-gl.css'

// MapLibre resolves its worker relative to its own module, which breaks once
// Vite pre-bundles it; point it at the emitted asset instead.
maplibregl.setWorkerUrl(workerUrl)

export { maplibregl }
