import { useEffect } from 'react'
import { useMap } from 'react-map-gl/maplibre'
import { addImage } from './images'

/** Draws the price tags and road shields the map asks for. */
export function MapImages() {
  const map = useMap().current?.getMap()
  useEffect(() => {
    map?.setMissingStyleImageResolver((id) => addImage(map, id))
    return () => {
      map?.setMissingStyleImageResolver(null)
    }
  }, [map])
  return null
}
