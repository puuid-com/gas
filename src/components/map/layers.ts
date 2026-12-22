import { SIGN_SPACE, tagImage } from './images'
import type {
  CircleLayerSpecification,
  ExpressionSpecification,
  LineLayerSpecification,
  SymbolLayerSpecification,
} from 'maplibre-gl'
import type { ResolvedTheme } from '#/stores/theme'
import type { MapPalette } from './palette'

export const SOURCE_ID = 'stations'
export const ROUTE_SOURCE_ID = 'route'
export const TARGET_SOURCE_ID = 'target'
export const INTERACTIVE_LAYERS = ['stations-circle', 'stations-label']

/** Prices take over from bare dots from this zoom. */
const LABEL_MINZOOM = 10

type Circle = Omit<CircleLayerSpecification, 'source'>
type Symbol = Omit<SymbolLayerSpecification, 'source'>
type Line = Omit<LineLayerSpecification, 'source'>

const tier = ['get', 'tier'] as ExpressionSpecification
const priced = ['>=', tier, 0] as ExpressionSpecification
/** Stations outside the chosen place or trip corridor are faded. */
const focused = ['!', ['get', 'dim']] as ExpressionSpecification

export function circleLayer(p: MapPalette, driving: boolean): Circle {
  // Leave the road visible through clusters of expensive alternatives.
  const opacity: ExpressionSpecification = driving
    ? ['case', ['!', focused], 0.08, ['<=', tier, 1], 0.9, 0.3]
    : ['case', focused, 1, 0.25]
  return {
    id: 'stations-circle',
    type: 'circle',
    layout: {
      // Cheaper tiers draw on top of pricier ones.
      'circle-sort-key': ['case', priced, ['-', 10, tier], 0],
    },
    paint: {
      'circle-color': [
        'match',
        tier,
        0,
        p.tiers[0],
        1,
        p.tiers[1],
        2,
        p.tiers[2],
        3,
        p.tiers[3],
        4,
        p.tiers[4],
        p.none,
      ],
      'circle-radius': driving
        ? ['interpolate', ['linear'], ['zoom'], 5, 2, 10, 3, 15, 7]
        : [
            'interpolate',
            ['linear'],
            ['zoom'],
            4,
            ['case', priced, ['case', ['==', tier, 0], 3.5, 2.5], 1.5],
            9,
            ['case', priced, ['case', ['<=', tier, 1], 6, 5], 3],
            13,
            ['case', priced, ['case', ['<=', tier, 1], 8, 7], 4],
          ],
      'circle-stroke-color': p.halo,
      'circle-stroke-width': [
        'interpolate',
        ['linear'],
        ['zoom'],
        4,
        0.5,
        10,
        1.5,
      ],
      'circle-opacity': opacity,
      'circle-stroke-opacity': opacity,
    },
  }
}

/** Price tags grow as the price drops; drive mode reads at arm's length. */
const LABEL_SIZE = {
  map: { cheapest: 18, cheap: 16, rest: 15 },
  drive: { cheapest: 28, cheap: 24, rest: 20 },
}

export function labelLayer(
  p: MapPalette,
  theme: ResolvedTheme,
  {
    driving,
    signId = '',
    everyZoom,
  }: {
    driving: boolean
    /** The highlighted station has its own price sign over the map. */
    signId?: string
    /** Few stations on the map (one town): price them however far out it is. */
    everyZoom: boolean
  },
): Symbol {
  const size = LABEL_SIZE[driving ? 'drive' : 'map']
  const near: ExpressionSpecification = ['>=', ['zoom'], LABEL_MINZOOM]
  return {
    id: 'stations-label',
    type: 'symbol',
    filter: [
      'all',
      priced,
      focused,
      ['!=', ['get', 'id'], signId],
      // From afar, only the lowest price of each region.
      ...(everyZoom ? [] : [['any', near, ['get', 'star']] as const]),
      // On the road only the low prices get a tag; the rest stay dots.
      ...(driving ? [near, ['<=', tier, 1] as const] : []),
    ] as ExpressionSpecification,
    layout: {
      'text-field': ['get', 'label'],
      'text-font': ['Noto Sans Bold'],
      'text-size': ['match', tier, 0, size.cheapest, 1, size.cheap, size.rest],
      'text-rotation-alignment': 'viewport',
      'icon-rotation-alignment': 'viewport',
      'text-anchor': 'bottom',
      'text-offset': [0, -1],
      'icon-image': [
        'case',
        ['==', tier, 0],
        tagImage(theme, 'low'),
        tagImage(theme, 'normal'),
      ],
      'icon-text-fit': 'both',
      'icon-text-fit-padding': driving ? [4, 6, 3, 6] : [1, 3, 0, 3],
      // Lower price = placed first, so the cheapest tags survive collisions.
      'symbol-sort-key': ['get', 'price'],
      'symbol-z-order': 'source',
    },
    paint: {
      'text-color': ['match', tier, 0, p.halo, 1, p.cheap, 4, p.dear, p.text],
    },
  }
}

/** Reserve the big sign's footprint, so no price tag ends up under it. */
export function signSpaceLayer(id: string, driving: boolean): Symbol {
  return {
    id: 'stations-sign-space',
    type: 'symbol',
    filter: ['==', ['get', 'id'], id],
    layout: {
      'icon-image': SIGN_SPACE,
      'icon-anchor': 'bottom',
      'icon-padding': driving ? 9 : 3,
      'icon-allow-overlap': true,
    },
  }
}

export function selectedLayer(p: MapPalette, id: string | undefined): Circle {
  return {
    id: 'stations-selected',
    type: 'circle',
    filter: ['==', ['get', 'id'], id ?? ''],
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 4, 8, 13, 12],
      'circle-color': 'transparent',
      'circle-stroke-color': p.user,
      'circle-stroke-width': 3,
    },
  }
}

const routeWidth = (extra: number): ExpressionSpecification => [
  'interpolate',
  ['linear'],
  ['zoom'],
  5,
  3.5 + extra,
  10,
  5 + extra,
  15,
  8 + extra,
]

/** Route casing then line, drawn under the stations. */
export function routeLayers(p: MapPalette): [Line, Line] {
  const layout = { 'line-join': 'round', 'line-cap': 'round' } as const
  return [
    {
      id: 'route-casing',
      type: 'line',
      layout,
      paint: { 'line-color': p.halo, 'line-width': routeWidth(3) },
    },
    {
      id: 'route-line',
      type: 'line',
      layout,
      paint: { 'line-color': p.user, 'line-width': routeWidth(0) },
    },
  ]
}

/** Dotted line from the car to the recommended station when no route leads there. */
export function targetLayer(p: MapPalette): Line {
  return {
    id: 'target-line',
    type: 'line',
    layout: { 'line-cap': 'round' },
    paint: {
      'line-color': p.text,
      'line-width': 3.5,
      'line-dasharray': [0.1, 2.2],
      'line-opacity': 0.75,
    },
  }
}
