import { createStore } from '@tanstack/react-store'
import { isTrip } from '#/lib/map-search'
import type { AppSearch, Place } from '#/lib/map-search'

/**
 * How the map and the trip planner were left, so switching to another tab and
 * back finds each the way it was.
 */
export const tabsStore = createStore<{
  map: Partial<AppSearch> | null
  trip: Partial<AppSearch> | null
  /** Where the front page opened. */
  town?: Place
}>({ map: null, trip: null })

export const rememberTab = (search: AppSearch) =>
  tabsStore.setState((s) => ({
    ...s,
    [isTrip(search) ? 'trip' : 'map']: search,
  }))

export const rememberTown = (town?: Place) =>
  tabsStore.setState((s) => ({ ...s, town }))
