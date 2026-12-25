import type { MapLayerMouseEvent } from 'react-map-gl/maplibre'

/** A finger lands this close to what it's after, in pixels. */
const REACH = 14

/** The station tapped, or the closest one within a finger's reach. */
export function stationAt({
  target: map,
  point,
  features,
}: MapLayerMouseEvent) {
  const hit = features?.at(0)
  if (hit) return hit.properties.id as string
  const around = map.queryRenderedFeatures(
    [
      [point.x - REACH, point.y - REACH],
      [point.x + REACH, point.y + REACH],
    ],
    { layers: ['stations-circle'] },
  )
  let nearest: string | undefined
  let reach = REACH
  for (const { geometry, properties } of around) {
    if (geometry.type !== 'Point') continue
    const [lng, lat] = geometry.coordinates
    const away = map.project([lng, lat]).dist(point)
    if (away <= reach) [nearest, reach] = [properties.id as string, away]
  }
  return nearest
}
