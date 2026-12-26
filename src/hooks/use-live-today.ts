import { useQuery } from '@tanstack/react-query'
import { stationsIn } from '#/hooks/use-cheapest'
import { withoutStale } from '#/lib/history'
import { staleStationsQueryOptions } from '#/lib/history.query'
import { priceRange } from '#/lib/pricing'
import { stationsQueryOptions } from '#/lib/stations.query'
import { withLivePrice } from '#/lib/today'
import type { Fuel } from '#/lib/stations'
import type { Today } from '#/lib/today'

/**
 * The front page's place by the prices posted there now, like the map under
 * it; by the last hourly check until they arrive. Costco counts whatever the
 * settings say, as it does in the days it is compared with.
 */
export function useLiveToday(checked: Today | null | undefined, fuel: Fuel) {
  const { data } = useQuery(stationsQueryOptions)
  const stale = useQuery(staleStationsQueryOptions)
  if (!checked || !data || stale.isPending) return checked
  const sellers = stationsIn(data.stations, checked.place).filter(
    (s) => s.prices[fuel] != null,
  )
  const current = withoutStale(
    sellers,
    (s) => s.id in (stale.data?.changedAt ?? {}),
  )
  const price = priceRange(current.map((s) => s.prices[fuel]!))?.median
  const at = Date.parse(data.generatedAt) / 1000
  return price == null || !Number.isFinite(at)
    ? checked
    : withLivePrice(checked, fuel, { at, price })
}
