import * as z from 'zod/mini'

export const SOURCE_URL = 'https://regieessencequebec.ca/stations.geojson.gz'

export const FUELS = ['regular', 'super', 'diesel'] as const
export type Fuel = (typeof FUELS)[number]

const GAS_TYPES: Record<string, Fuel | undefined> = {
  Régulier: 'regular',
  Super: 'super',
  Diesel: 'diesel',
}

/** Rough Quebec bounding box; the feed contains a test row at [0, 0]. */
const QUEBEC_BBOX = { minLng: -80, maxLng: -56, minLat: 44, maxLat: 63 }

export interface Station {
  id: string
  name: string
  brand: string | null
  address: string
  city: string
  postalCode: string
  region: string
  lng: number
  lat: number
  /** Price in cents per litre, or null when not sold or unavailable. */
  prices: Record<Fuel, number | null>
}

export interface StationsData {
  generatedAt: string
  stations: Array<Station>
}

const text = z.nullish(z.string())

const upstreamSchema = z.object({
  metadata: z.looseObject({ generated_at: z.string() }),
  features: z.array(
    z.object({
      geometry: z.object({
        coordinates: z.tuple([z.number(), z.number()], z.number()),
      }),
      properties: z.object({
        Name: text,
        brand: text,
        Address: text,
        PostalCode: text,
        Region: text,
        Prices: z.nullish(
          z.array(
            z.object({
              GasType: z.string(),
              Price: text,
              IsAvailable: z.nullish(z.boolean()),
            }),
          ),
        ),
      }),
    }),
  ),
})

/** Costco sells gas to its members only. */
export const isCostco = (name: string) => /costco/i.test(name)

/** "199.4¢" → 199.4 */
export function parsePrice(raw: string | null | undefined): number | null {
  if (!raw) return null
  const value = Number.parseFloat(raw.replace(',', '.').replace(/[^\d.]/g, ''))
  return Number.isFinite(value) && value > 0 ? value : null
}

export function slugify(value: string) {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

const PARTICLES = new Set([
  'à',
  'd',
  'l',
  's',
  'de',
  'du',
  'des',
  'la',
  'le',
  'les',
  'sur',
  'en',
  'aux',
  'et',
])

/** "SAINT-JEAN-SUR-RICHELIEU" → "Saint-Jean-sur-Richelieu"; mixed case is kept. */
function tidyCase(value: string) {
  if (value !== value.toUpperCase()) return value
  return value
    .toLowerCase()
    .replace(/\p{L}+/gu, (word, offset: number) =>
      offset > 0 && PARTICLES.has(word)
        ? word
        : word[0].toUpperCase() + word.slice(1),
    )
}

function cleanBrand(brand: string | null | undefined) {
  const trimmed = brand?.trim()
  if (!trimmed || trimmed.toLowerCase() === 'aucun') return null
  return trimmed
}

export function normalizeStations(input: unknown): StationsData {
  const data = upstreamSchema.parse(input)
  const seen = new Set<string>()
  const stations: Array<Station> = []

  for (const feature of data.features) {
    const [lng, lat] = feature.geometry.coordinates
    if (
      lng < QUEBEC_BBOX.minLng ||
      lng > QUEBEC_BBOX.maxLng ||
      lat < QUEBEC_BBOX.minLat ||
      lat > QUEBEC_BBOX.maxLat
    ) {
      continue
    }

    const p = feature.properties
    const address = p.Address?.trim() ?? ''
    const postalCode = p.PostalCode?.trim() ?? ''

    let id = slugify(`${postalCode} ${address}`) || `${lng},${lat}`
    for (let n = 2; seen.has(id); n++) id = `${id}-${n}`
    seen.add(id)

    const prices: Station['prices'] = {
      regular: null,
      super: null,
      diesel: null,
    }
    for (const entry of p.Prices ?? []) {
      const fuel = GAS_TYPES[entry.GasType]
      if (fuel && entry.IsAvailable !== false)
        prices[fuel] = parsePrice(entry.Price)
    }

    const comma = address.lastIndexOf(',')
    stations.push({
      id,
      name: p.Name?.trim() || cleanBrand(p.brand) || address,
      brand: cleanBrand(p.brand),
      address,
      city: comma >= 0 ? tidyCase(address.slice(comma + 1).trim()) : '',
      postalCode,
      region: p.Region?.trim() || '—',
      lng,
      lat,
      prices,
    })
  }

  return { generatedAt: data.metadata.generated_at, stations }
}

async function readJson(res: Response): Promise<unknown> {
  const bytes = new Uint8Array(await res.arrayBuffer())
  // The blob is normally served with `content-encoding: gzip` and decoded by
  // fetch; fall back to manual decompression if it ever arrives raw.
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    const stream = new Blob([bytes])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'))
    return new Response(stream).json()
  }
  return JSON.parse(new TextDecoder().decode(bytes))
}

/**
 * The Régie serves the feed from a CDN with open CORS and a 60 s cache, so
 * the browser fetches it directly.
 */
export async function fetchStations(
  signal?: AbortSignal,
): Promise<StationsData> {
  const res = await fetch(SOURCE_URL, { signal })
  if (!res.ok) throw new Error(`Price feed responded ${res.status}`)
  return normalizeStations(await readJson(res))
}
