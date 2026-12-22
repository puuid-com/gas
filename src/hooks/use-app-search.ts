import { getRouteApi } from '@tanstack/react-router'
import type { AppSearch } from '#/lib/map-search'

const appRoute = getRouteApi('/map')

export function useAppSearch() {
  return appRoute.useSearch()
}

/** Merge a patch into the URL state. Replaces history unless `push` is set. */
export function useSetSearch() {
  const navigate = appRoute.useNavigate()
  return (patch: Partial<AppSearch>, { push = false } = {}) =>
    navigate({
      to: '.',
      search: (prev) => ({ ...prev, ...patch }),
      replace: !push,
    })
}

/** Open a station on the map, or none. The browser's back closes it too. */
export function useOpenStation() {
  const { station: open } = useAppSearch()
  const setSearch = useSetSearch()
  return (station?: string) =>
    setSearch({ station, view: 'map' }, { push: station != null && !open })
}
