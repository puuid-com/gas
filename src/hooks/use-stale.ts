import { useQuery } from '@tanstack/react-query'
import { unchangedDays } from '#/lib/history'
import { staleStationsQueryOptions } from '#/lib/history.query'
import type { StaleIds } from '#/lib/pricing'

const NONE: StaleIds = {}

/**
 * Stations whose prices sat unchanged long enough that they probably weren't
 * updated, by id. Empty until that's known.
 */
export const useStaleStations = (): StaleIds =>
  useQuery(staleStationsQueryOptions).data?.changedAt ?? NONE

/** Days since such a station's prices moved; undefined for all the others. */
export function useStaleDays(id: string) {
  const { data } = useQuery({
    ...staleStationsQueryOptions,
    select: ({ asOf, changedAt }) => {
      const since = changedAt[id] as number | undefined
      return since == null || asOf == null
        ? undefined
        : unchangedDays(since, asOf)
    },
  })
  return data
}
