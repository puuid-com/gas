import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { sharedAnswer } from '#/server/cache.server'
import { getDb } from '#/server/db.server'
import {
  getCityHistory,
  getMarket,
  getPlaceHours,
  getRegionHistory,
  getStaleStations,
  getStation,
  getStationHistory,
  getToday,
  listStaleStations,
  searchStations,
} from '#/server/history'
import { visitorCity } from '#/server/visitor.server'
import { QUEBEC, RANGES } from './history'
import { FUELS } from './stations'

const id = z.string().min(1).max(200)
const region = z.string().max(100).optional()

/** The front page's place, or the visitor's town when none was ever picked. */
export const fetchToday = createServerFn({ method: 'GET' })
  .validator(z.object({ city: id.optional(), region }))
  .handler(async ({ data }) => {
    const city = data.city ?? (data.region == null ? visitorCity() : undefined)
    const today = (place: Parameters<typeof getToday>[1]) =>
      sharedAnswer(['today', ...Object.entries(place).flat()], () =>
        getToday(getDb(), place),
      )
    return (
      (city && (await today({ city }))) ||
      (data.region && (await today({ region: data.region }))) ||
      today({ region: QUEBEC })
    )
  })

export const fetchMarket = createServerFn({ method: 'GET' })
  .validator(z.object({ fuel: z.enum(FUELS) }))
  .handler(({ data }) =>
    sharedAnswer(['market', data.fuel], () => getMarket(getDb(), data)),
  )

export const fetchRegionHistory = createServerFn({ method: 'GET' })
  .validator(z.object({ fuel: z.enum(FUELS), region, range: z.enum(RANGES) }))
  .handler(({ data }) =>
    sharedAnswer(['region', data.fuel, data.range, data.region], () =>
      getRegionHistory(getDb(), data),
    ),
  )

export const fetchCityHistory = createServerFn({ method: 'GET' })
  .validator(z.object({ city: id, fuel: z.enum(FUELS), range: z.enum(RANGES) }))
  .handler(({ data }) =>
    sharedAnswer(['city', data.fuel, data.range, data.city], () =>
      getCityHistory(getDb(), data),
    ),
  )

/** What a place's regions, towns or stations charged, hour by hour. */
export const fetchPlaceHours = createServerFn({ method: 'GET' })
  .validator(z.object({ fuel: z.enum(FUELS), region, city: id.optional() }))
  .handler(({ data }) =>
    sharedAnswer(['hours', data.fuel, data.region, data.city], () =>
      getPlaceHours(getDb(), data),
    ),
  )

export const fetchStation = createServerFn({ method: 'GET' })
  .validator(z.object({ id }))
  .handler(({ data }) => getStation(getDb(), data.id))

export const fetchStationHistory = createServerFn({ method: 'GET' })
  .validator(z.object({ id, fuel: z.enum(FUELS), range: z.enum(RANGES) }))
  .handler(({ data }) =>
    sharedAnswer(['station', data.fuel, data.range, data.id], () =>
      getStationHistory(getDb(), data),
    ),
  )

export const fetchStaleStations = createServerFn({ method: 'GET' }).handler(
  () => sharedAnswer(['stale'], () => getStaleStations(getDb())),
)

export const fetchStaleList = createServerFn({ method: 'GET' })
  .validator(z.object({ region }))
  .handler(({ data }) =>
    sharedAnswer(['stale-list', data.region], () =>
      listStaleStations(getDb(), data),
    ),
  )

export const fetchStationSearch = createServerFn({ method: 'GET' })
  .validator(z.object({ query: z.string().max(100) }))
  .handler(({ data }) => searchStations(getDb(), data.query))
