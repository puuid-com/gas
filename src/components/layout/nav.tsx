import {
  IconChartHistogram,
  IconGasStation,
  IconMap2,
  IconRoute,
} from '@tabler/icons-react'
import { linkOptions, useRouterState } from '@tanstack/react-router'
import { useSelector } from '@tanstack/react-store'
import { isTrip, placeSearch } from '#/lib/map-search'
import { locationStore } from '#/stores/location'
import { useScope } from '#/stores/scope'
import { tabsStore } from '#/stores/tabs'
import { m } from '#/paraglide/messages'
import type { AppSearch } from '#/lib/map-search'

/**
 * The four places everything lives, with links that carry along the fuel and
 * the town being looked at.
 */
export function useTabs() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const search = useRouterState({
    select: (s) => s.location.search as Partial<AppSearch>,
  })
  const located = useSelector(locationStore, (s) => s.fix != null)
  const left = useSelector(tabsStore, (s) => s)
  const scope = useScope()
  const home = placeSearch(scope.place ?? left.town)

  const onMap = pathname === '/map'
  const onStats = pathname === '/history'
  const onTrip = onMap && isTrip(search)
  const fuel = ((onMap || onStats) && search.fuel) || scope.fuel

  return [
    {
      id: 'today',
      icon: IconGasStation,
      label: m.nav_today(),
      active: pathname === '/',
      link: linkOptions({ to: '/' }),
    },
    {
      id: 'map',
      icon: IconMap2,
      label: m.nav_map(),
      active: onMap && !onTrip,
      link: linkOptions({
        to: '/map',
        search: {
          // Once we know where someone is, the map opens around them.
          ...(left.map ?? (located ? {} : home)),
          view: 'map',
          fuel,
        },
      }),
    },
    {
      id: 'trip',
      icon: IconRoute,
      label: m.tab_trip(),
      active: onTrip,
      link: linkOptions({
        to: '/map',
        search: { view: 'list', ...left.trip, tab: 'trip', fuel },
      }),
    },
    {
      id: 'stats',
      icon: IconChartHistogram,
      label: m.nav_stats(),
      active: onStats,
      link: linkOptions({
        to: '/history',
        // A trip crosses towns, so it says nothing about which one to show.
        search: {
          ...(onMap && !onTrip ? placeSearch(search) : home),
          fuel,
        },
      }),
    },
  ]
}
