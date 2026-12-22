import * as z from 'zod/mini'
import { parseLatLng } from '#/lib/geo'
import { FUELS } from '#/lib/stations'

export const searchDefaults = {
  fuel: 'regular',
  view: 'map',
  tab: 'stations',
} as const

/** Left out when it's missing or makes no sense: a link always opens. */
const optional = <T extends z.ZodMiniType>(schema: T) =>
  z.catch(z.optional(schema), undefined)

const latLng = optional(
  z.string().check(z.refine((value) => parseLatLng(value) != null)),
)
// Search values are JSON-parsed first, so a name like "2020" arrives as a number.
const placeName = optional(z.coerce.string().check(z.maxLength(120)))

export const searchSchema = z.object({
  fuel: z.catch(
    z._default(z.enum(FUELS), searchDefaults.fuel),
    searchDefaults.fuel,
  ),
  view: z.catch(
    z._default(z.enum(['map', 'list']), searchDefaults.view),
    searchDefaults.view,
  ),
  tab: z.catch(
    z._default(z.enum(['stations', 'trip', 'regions']), searchDefaults.tab),
    searchDefaults.tab,
  ),
  region: optional(z.string()),
  /** City id (src/lib/cities.ts). */
  city: optional(z.string()),
  station: optional(z.string()),
  /** Trip destination as "lat,lng", with its display name. */
  to: latLng,
  toName: placeName,
  /** Trip start; absent means "my location". */
  from: latLng,
  fromName: placeName,
})

export type AppSearch = z.infer<typeof searchSchema>

/** Planning a trip, or on one: older links name a destination and no tab. */
export const isTrip = ({ tab, to }: Partial<AppSearch>) =>
  tab === 'trip' || to != null

/** A town or a region, as links name it; neither is all of Quebec. */
export type Place = Partial<Record<'city' | 'region', string>>

export const placeSearch = ({ city, region }: Place = {}): Place =>
  city ? { city } : region ? { region } : {}
