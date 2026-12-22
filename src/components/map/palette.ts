import type { Tier } from '#/lib/pricing'
import type { ResolvedTheme } from '#/stores/theme'

export interface MapPalette {
  tiers: Record<Tier, string>
  none: string
  cheap: string
  dear: string
  halo: string
  text: string
  tag: string
  tagEdge: string
  user: string
  land: string
  town: string
  park: string
  water: string
  road: string
  roadEdge: string
  highway: string
  highwayEdge: string
  label: string
}

/** Read the theme's CSS tokens so the map and the UI share one palette. */
function readPalette(): MapPalette {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string) => css.getPropertyValue(name).trim()
  return {
    tiers: {
      0: v('--tier-0'),
      1: v('--tier-1'),
      2: v('--tier-2'),
      3: v('--tier-3'),
      4: v('--tier-4'),
    },
    none: v('--tier-none'),
    cheap: v('--cheap'),
    dear: v('--dear'),
    halo: v('--map-halo'),
    text: v('--map-text'),
    tag: v('--card'),
    tagEdge: v('--input'),
    user: v('--user'),
    land: v('--map-land'),
    town: v('--map-town'),
    park: v('--map-park'),
    water: v('--map-water'),
    road: v('--map-road'),
    roadEdge: v('--map-road-edge'),
    highway: v('--map-highway'),
    highwayEdge: v('--map-highway-edge'),
    label: v('--map-label'),
  }
}

const palettes = new Map<ResolvedTheme, MapPalette>()

/** A theme's colours, read the first time it is on the page. */
export function paletteOf(theme: ResolvedTheme) {
  let palette = palettes.get(theme)
  if (!palette) palettes.set(theme, (palette = readPalette()))
  return palette
}
