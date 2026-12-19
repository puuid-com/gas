import { z } from 'zod'
import { parseLatLng } from '#/lib/geo'
import { FUELS } from '#/lib/stations'

export const searchDefaults = {
  fuel: 'regular',
  view: 'map',
  tab: 'stations',
} as const

const latLng = z
  .string()
  .refine((value) => parseLatLng(value) != null)
  .optional()
  .catch(undefined)
// Search values are JSON-parsed first, so a name like "2020" arrives as a number.
const placeName = z.coerce.string().max(120).optional().catch(undefined)

export const searchSchema = z.object({
  fuel: z.enum(FUELS).default(searchDefaults.fuel).catch(searchDefaults.fuel),
  view: z
    .enum(['map', 'list'])
    .default(searchDefaults.view)
    .catch(searchDefaults.view),
  tab: z
    .enum(['stations', 'trip', 'regions'])
    .default(searchDefaults.tab)
    .catch(searchDefaults.tab),
  region: z.string().optional().catch(undefined),
  /** City id (src/lib/cities.ts): only its stations show. */
  city: z.string().optional().catch(undefined),
  station: z.string().optional().catch(undefined),
  /** Trip destination as "lat,lng", with its display name. */
  to: latLng,
  toName: placeName,
  /** Trip start; absent means "my location". */
  from: latLng,
  fromName: placeName,
})

export type AppSearch = z.infer<typeof searchSchema>
