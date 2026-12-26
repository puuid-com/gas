import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import {
  fetchCityHistory,
  fetchMarket,
  fetchPlaceHours,
  fetchRegionHistory,
  fetchStaleList,
  fetchStaleStations,
  fetchStation,
  fetchStationHistory,
  fetchStationSearch,
  fetchToday,
} from './history.functions'
import type { Range } from './history'
import type { Fuel } from './stations'
import type { PlaceRef } from './today'

// Prices are checked once an hour; nothing here goes stale quickly.
const staleTime = 10 * 60_000

/** The front page's place, or wherever the visitor seems to be. */
export const todayQueryOptions = (place?: PlaceRef) =>
  queryOptions({
    queryKey: ['history', 'today', place ?? null],
    queryFn: () => fetchToday({ data: place ?? {} }),
    staleTime,
    // It is shown beside live prices, however long the page stays open.
    refetchInterval: staleTime,
  })

/** Every region side by side. */
export const marketQueryOptions = (fuel: Fuel) =>
  queryOptions({
    queryKey: ['history', 'market', fuel],
    queryFn: () => fetchMarket({ data: { fuel } }),
    staleTime,
  })

export const regionHistoryQueryOptions = (input: {
  fuel: Fuel
  region?: string
  range: Range
}) =>
  queryOptions({
    queryKey: ['history', 'region', input],
    queryFn: () => fetchRegionHistory({ data: input }),
    staleTime,
  })

export const cityHistoryQueryOptions = (input: {
  city: string
  fuel: Fuel
  range: Range
}) =>
  queryOptions({
    queryKey: ['history', 'city', input],
    queryFn: () => fetchCityHistory({ data: input }),
    staleTime,
  })

/** A place's regions, towns or stations, hour by hour. */
export const placeHoursQueryOptions = (input: {
  fuel: Fuel
  region?: string
  city?: string
}) =>
  queryOptions({
    queryKey: ['history', 'hours', input],
    queryFn: () => fetchPlaceHours({ data: input }),
    staleTime,
  })

/** A station's current prices and freshness, for its card on the map. */
export const stationQueryOptions = (id: string) =>
  queryOptions({
    queryKey: ['history', 'station', id],
    queryFn: () => fetchStation({ data: { id } }),
    staleTime,
  })

/** A station's prices over one range, for one fuel. */
export const stationHistoryQueryOptions = (input: {
  id: string
  fuel: Fuel
  range: Range
}) =>
  queryOptions({
    queryKey: ['history', 'station-prices', input],
    queryFn: () => fetchStationHistory({ data: input }),
    staleTime,
  })

export const staleStationsQueryOptions = queryOptions({
  queryKey: ['history', 'stale'],
  queryFn: () => fetchStaleStations(),
  staleTime,
})

export const staleListQueryOptions = (region?: string) =>
  queryOptions({
    queryKey: ['history', 'stale-list', region ?? null],
    queryFn: () => fetchStaleList({ data: { region } }),
    staleTime,
  })

export const stationSearchQueryOptions = (query: string) =>
  queryOptions({
    queryKey: ['history', 'search', query],
    queryFn: () => fetchStationSearch({ data: { query } }),
    enabled: query.trim().length >= 2,
    staleTime,
    placeholderData: keepPreviousData,
  })
