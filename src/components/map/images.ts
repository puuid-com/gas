import { paletteOf } from './palette'
import type { Map as MapLibreMap, StyleImageMetadata } from 'maplibre-gl'
import type { ResolvedTheme } from '#/stores/theme'

export const SHIELD = 'autoroute-shield'
export const SIGN_SPACE = 'sign-space'

type Tag = 'low' | 'normal'

export const tagImage = (theme: ResolvedTheme, tag: Tag) =>
  `tag-${theme}-${tag}`

interface MapImage {
  data: ImageData
  options?: Partial<StyleImageMetadata>
}

/** Drawn twice as fine as it shows, for sharp screens. */
const RATIO = 2

function canvas(width: number, height: number) {
  const el = document.createElement('canvas')
  el.width = width * RATIO
  el.height = height * RATIO
  const ctx = el.getContext('2d')!
  ctx.scale(RATIO, RATIO)
  return ctx
}

const pixels = (ctx: CanvasRenderingContext2D) =>
  ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)

const scaled = <const T extends ReadonlyArray<number>>(values: T) =>
  values.map((v) => v * RATIO) as { -readonly [K in keyof T]: number }

/**
 * A price tag whose tip points at its station. It stretches around whatever
 * price it carries, beside the tip, so that stays in the middle. Only the
 * lowest prices are filled in; the text colours the others.
 */
function drawTag(theme: ResolvedTheme, tag: Tag): MapImage {
  const p = paletteOf(theme)
  const [w, h, r, tip] = [40, 34, 9, 5]
  // Room for the shadow around the tag.
  const [left, top, right, bottom] = [4, 3, w - 4, h - 4 - tip]
  const middle = w / 2
  const ctx = canvas(w, h)
  ctx.beginPath()
  ctx.moveTo(left + r, top)
  ctx.arcTo(right, top, right, bottom, r)
  ctx.arcTo(right, bottom, left, bottom, r)
  ctx.lineTo(middle + tip, bottom)
  ctx.lineTo(middle, bottom + tip)
  ctx.lineTo(middle - tip, bottom)
  ctx.arcTo(left, bottom, left, top, r)
  ctx.arcTo(left, top, right, top, r)
  ctx.closePath()
  ctx.save()
  ctx.shadowColor = 'rgb(20 22 26 / 0.35)'
  ctx.shadowBlur = 3 * RATIO
  ctx.shadowOffsetY = 1 * RATIO
  ctx.fillStyle = tag === 'low' ? p.tiers[0] : p.tag
  ctx.fill()
  ctx.restore()
  ctx.lineWidth = 1
  ctx.strokeStyle = tag === 'low' ? p.halo : p.tagEdge
  ctx.stroke()
  return {
    data: pixels(ctx),
    options: {
      pixelRatio: RATIO,
      stretchX: [
        scaled([left + r, middle - tip]),
        scaled([middle + tip, right - r]),
      ],
      stretchY: [scaled([top + r, bottom - r])],
      content: scaled([left + 4, top + 3, right - 4, bottom - 2]),
    },
  }
}

/** Québec's autoroute shield: a red crown over a blue body. */
function drawShield(): MapImage {
  const [w, h, crown, r, edge] = [16, 18, 4, 3, 1.5]
  const ctx = canvas(w, h)
  ctx.beginPath()
  ctx.roundRect(edge / 2, edge / 2, w - edge, h - edge, r)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.beginPath()
  ctx.roundRect(edge, edge, w - edge * 2, h - edge * 2, r - edge / 2)
  ctx.clip()
  ctx.fillStyle = '#1b4f9e'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#d7282f'
  ctx.fillRect(0, 0, w, edge + crown)
  return {
    data: pixels(ctx),
    options: {
      pixelRatio: RATIO,
      // Stretch only the blue body so the crown keeps its height.
      stretchX: [scaled([r, w - r])],
      stretchY: [scaled([edge + crown + 1, h - r])],
      content: scaled([r, edge + crown, w - r, h - edge]),
    },
  }
}

const TAGS: Record<string, () => MapImage> = {
  [SHIELD]: drawShield,
  [SIGN_SPACE]: () => ({ data: new ImageData(108, 74) }),
  [tagImage('light', 'low')]: () => drawTag('light', 'low'),
  [tagImage('light', 'normal')]: () => drawTag('light', 'normal'),
  [tagImage('dark', 'low')]: () => drawTag('dark', 'low'),
  [tagImage('dark', 'normal')]: () => drawTag('dark', 'normal'),
}

/** Draw an image the first time the map asks for it. */
export function addImage(map: MapLibreMap, id: string) {
  if (!(id in TAGS) || map.hasImage(id)) return
  const { data, options } = TAGS[id]()
  map.addImage(id, data, options)
}
