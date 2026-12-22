import { paletteOf } from './palette'
import { SHIELD } from './images'
import type {
  ExpressionSpecification,
  LayerSpecification,
  StyleSpecification,
} from 'maplibre-gl'
import type { ResolvedTheme } from '#/stores/theme'
import type { MapPalette } from './palette'

/**
 * The map under the prices: land, water, roads and names, in the site's own
 * colours. Drawn here rather than fetched as a ready-made style, so there is
 * nothing on it that doesn't help someone find a gas station, and one less
 * thing to wait for.
 */

const TILES = 'https://tiles.openfreemap.org'

type Expression = ExpressionSpecification

const isClass = (...classes: Array<string>): Expression => [
  'match',
  ['get', 'class'],
  classes,
  true,
  false,
]

/** A size that grows with the zoom: pairs of zoom and pixels. */
const byZoom = (...stops: Array<number>): Expression => [
  'interpolate',
  ['exponential', 1.4],
  ['zoom'],
  ...stops,
]

const MAJOR = ['trunk', 'primary', 'secondary', 'tertiary']

function ground(p: MapPalette): Array<LayerSpecification> {
  return [
    {
      id: 'land',
      type: 'background',
      paint: { 'background-color': p.land },
    },
    {
      id: 'town',
      type: 'fill',
      ...from('landuse'),
      filter: isClass('residential', 'commercial', 'industrial', 'retail'),
      paint: { 'fill-color': p.town },
    },
    {
      id: 'wood',
      type: 'fill',
      ...from('landcover'),
      minzoom: 7,
      filter: isClass('wood', 'grass'),
      paint: {
        'fill-color': p.park,
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 7, 0, 10, 0.75],
      },
    },
    {
      id: 'park',
      type: 'fill',
      ...from('park'),
      paint: { 'fill-color': p.park },
    },
    {
      id: 'water',
      type: 'fill',
      ...from('water'),
      filter: ['!=', ['get', 'brunnel'], 'tunnel'],
      paint: { 'fill-color': p.water },
    },
    {
      id: 'waterway',
      type: 'line',
      ...from('waterway'),
      minzoom: 9,
      paint: { 'line-color': p.water, 'line-width': byZoom(9, 0.7, 16, 4) },
    },
    {
      id: 'building',
      type: 'fill',
      ...from('building'),
      minzoom: 14,
      paint: {
        'fill-color': p.roadEdge,
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 15, 0.6],
      },
    },
  ]
}

function roads(p: MapPalette): Array<LayerSpecification> {
  const round = { 'line-cap': 'round', 'line-join': 'round' } as const
  const road = (
    id: string,
    minzoom: number,
    classes: Array<string>,
    color: string,
    width: Expression,
  ): LayerSpecification => ({
    id,
    type: 'line',
    ...from('transportation'),
    minzoom,
    filter: isClass(...classes),
    layout: round,
    paint: { 'line-color': color, 'line-width': width },
  })
  return [
    road(
      'street',
      12,
      ['minor', 'service', 'track'],
      p.road,
      byZoom(12, 0.6, 14, 2, 20, 26),
    ),
    road('road-edge', 9, MAJOR, p.roadEdge, byZoom(9, 1.4, 12, 3.6, 20, 34)),
    road('road', 7, MAJOR, p.road, byZoom(7, 0.6, 9, 0.9, 12, 2.4, 20, 30)),
    road(
      'highway-edge',
      5,
      ['motorway'],
      p.highwayEdge,
      byZoom(5, 1.6, 9, 3.4, 12, 6, 20, 46),
    ),
    road(
      'highway',
      5,
      ['motorway'],
      p.highway,
      byZoom(5, 0.8, 9, 2.2, 12, 4.4, 20, 40),
    ),
  ]
}

/** Names in the language of the page, where the map knows them. */
const nameIn = (locale: string): Expression => [
  'coalesce',
  ['get', `name:${locale}`],
  ['get', 'name:latin'],
  ['get', 'name'],
]

function names(p: MapPalette, locale: string): Array<LayerSpecification> {
  const name = nameIn(locale)
  const paint = {
    'text-color': p.label,
    'text-halo-color': p.land,
    'text-halo-width': 1.5,
  }
  const place = (
    id: string,
    minzoom: number,
    maxzoom: number,
    classes: Array<string>,
    bold: boolean,
    size: Expression,
  ): LayerSpecification => ({
    id,
    type: 'symbol',
    ...from('place'),
    minzoom,
    maxzoom,
    filter: isClass(...classes),
    layout: {
      'text-field': name,
      'text-font': [bold ? 'Noto Sans Bold' : 'Noto Sans Regular'],
      'text-size': size,
      'text-max-width': 8,
      // The biggest towns get their name first.
      'symbol-sort-key': ['coalesce', ['get', 'rank'], 99],
    },
    paint,
  })
  return [
    {
      id: 'water-name',
      type: 'symbol',
      ...from('water_name'),
      minzoom: 6,
      layout: {
        'text-field': name,
        'text-font': ['Noto Sans Italic'],
        'text-size': 12,
        'text-max-width': 6,
      },
      paint: { ...paint, 'text-halo-color': p.water },
    },
    {
      id: 'road-name',
      type: 'symbol',
      ...from('transportation_name'),
      minzoom: 13,
      filter: ['!=', ['get', 'class'], 'motorway'],
      layout: {
        'symbol-placement': 'line',
        'text-field': name,
        'text-font': ['Noto Sans Regular'],
        'text-size': byZoom(13, 11, 18, 15),
      },
      paint,
    },
    place('hood', 12, 16, ['suburb'], false, byZoom(12, 11, 16, 14)),
    place(
      'village',
      9,
      15,
      ['village', 'hamlet'],
      false,
      byZoom(9, 11, 14, 15),
    ),
    place('small-town', 7, 15, ['town'], false, byZoom(7, 11, 14, 17)),
    place('city', 4, 14, ['city'], true, byZoom(4, 11, 8, 14, 13, 20)),
    {
      id: 'highway-shield',
      type: 'symbol',
      ...from('transportation_name'),
      minzoom: 7,
      filter: [
        'all',
        isClass('motorway'),
        [
          'match',
          ['get', 'network'],
          ['ca-provincial-arterial', 'ca-transcanada'],
          true,
          false,
        ],
        ['<=', ['get', 'ref_length'], 4],
      ],
      layout: {
        'symbol-placement': 'line',
        'symbol-spacing': 320,
        'text-field': ['get', 'ref'],
        'text-font': ['Noto Sans Bold'],
        'text-size': byZoom(6, 10, 10, 12),
        'text-rotation-alignment': 'viewport',
        'icon-rotation-alignment': 'viewport',
        'icon-image': SHIELD,
        'icon-text-fit': 'both',
        'icon-text-fit-padding': [1, 4, 1, 4],
      },
      paint: { 'text-color': '#ffffff' },
    },
  ]
}

const from = (layer: string) =>
  ({ source: 'openmaptiles', 'source-layer': layer }) as const

const styles = new Map<string, StyleSpecification>()

/** One style per theme and language, so the map can tell nothing changed. */
export function basemap(theme: ResolvedTheme, locale: string) {
  const key = `${theme} ${locale}`
  let style = styles.get(key)
  if (!style) {
    const p = paletteOf(theme)
    style = {
      version: 8,
      glyphs: `${TILES}/fonts/{fontstack}/{range}.pbf`,
      sources: {
        openmaptiles: { type: 'vector', url: `${TILES}/planet` },
      },
      layers: [
        ...ground(p),
        ...roads(p),
        {
          id: 'border',
          type: 'line',
          ...from('boundary'),
          filter: [
            'all',
            ['<=', ['coalesce', ['get', 'admin_level'], 99], 4],
            ['!=', ['get', 'maritime'], 1],
          ],
          paint: {
            'line-color': p.label,
            'line-opacity': 0.45,
            'line-width': 1,
            'line-dasharray': [4, 3],
          },
        },
        ...names(p, locale),
      ],
    }
    styles.set(key, style)
  }
  return style
}
