import { getRouteApi } from '@tanstack/react-router'
import type { HistorySearch } from '#/routes/_site/history'

const historyRoute = getRouteApi('/_site/history')

export function useHistorySearch() {
  return historyRoute.useSearch()
}

/** Merge a patch into the history page's URL, keeping the scroll position. */
export function useSetHistorySearch() {
  const navigate = historyRoute.useNavigate()
  return (patch: Partial<HistorySearch>) =>
    navigate({
      to: '.',
      search: (prev) => ({ ...prev, ...patch }),
      replace: true,
      resetScroll: false,
    })
}

/** Show one region, city or station, or all of Quebec, from the top. */
export function usePickPlace() {
  const navigate = historyRoute.useNavigate()
  return (place: Pick<HistorySearch, 'region' | 'city' | 'station'>) =>
    navigate({
      to: '.',
      search: ({ fuel, range }) => ({ fuel, range, ...place }),
    })
}
