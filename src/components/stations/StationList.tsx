import { useState } from 'react'
import { IconMap } from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { RowList } from '#/components/stations/RowList'
import { RowSkeletons } from '#/components/stations/RowSkeletons'
import { StationRow } from '#/components/stations/StationRow'
import { Button } from '#/components/ui/button'
import { Skeleton } from '#/components/ui/skeleton'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useMapPlace } from '#/hooks/use-stations'
import { formatDistance } from '#/lib/geo'
import { inTown, listSummary, streetOf, townAndStreet } from '#/lib/i18n'
import { locateOnce } from '#/stores/location'
import {
  QUEBEC_BOUNDS,
  mapStore,
  moveMap,
  setFound,
  setPointed,
} from '#/stores/map'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { Candidate, Nearby } from '#/lib/pricing'

type Sort = 'price' | 'distance'

/** What the stations listed have in common. */
export function useListTitle() {
  const place = useMapPlace()
  const words = useSelector(mapStore, (s) => s.words)
  if (words) return m.list_named({ words })
  if (!place) return m.list_here()
  return place.kind === 'town'
    ? m.near_town({ town: inTown(place.name) })
    : m.list_region({ region: place.name })
}

/** A station of the list, leading to its details on the map. */
export function CandidateRow({
  candidate: { station, price, distanceKm },
  median,
  best,
}: {
  candidate: Candidate
  median?: number | null
  best: boolean
}) {
  const search = useAppSearch()
  const inOneTown = useMapPlace()?.kind === 'town'
  return (
    <StationRow
      station={station}
      price={price}
      median={median}
      best={best}
      away={distanceKm == null ? null : formatDistance(distanceKm, getLocale())}
      detail={inOneTown ? streetOf(station) : townAndStreet(station)}
      search={{ ...search, station: station.id, view: 'map' }}
      replace={search.station != null}
    />
  )
}

/** Every station on the map, the cheapest first. */
export function StationList({ nearby }: { nearby: Nearby | null }) {
  const setSearch = useSetSearch()
  const [sort, setSort] = useState<Sort>('price')
  const bounds = useSelector(mapStore, (s) => s.bounds)
  const title = useListTitle()
  const candidates = nearby?.candidates ?? []
  // Nothing to measure from: only the price can sort.
  const sorted: Sort = candidates[0]?.distanceKm == null ? 'price' : sort
  const rows =
    sorted === 'price'
      ? candidates
      : [...candidates].sort((a, b) => a.distanceKm! - b.distanceKm!)
  const cheapest = candidates.at(0)

  return (
    <RowList
      rows={rows}
      keyOf={(row) => row.station.id}
      about={bounds}
      header={
        <div className="grid gap-3 px-5 pt-3 pb-3 lg:pt-5">
          <div>
            <h2 className="text-xl leading-tight font-bold tracking-tight text-balance wrap-anywhere">
              {title}
            </h2>
            {nearby ? (
              <p className="mt-0.5 text-sm text-muted-foreground">
                {listSummary(nearby)}
              </p>
            ) : (
              <Skeleton className="mt-2 mb-1 h-4 w-48" />
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <ToggleGroup
              type="single"
              value={sorted}
              aria-label={m.sort_label()}
              onValueChange={async (value) => {
                if (!value) return
                if (value === 'distance' && !(await locateOnce())) return
                setSort(value as Sort)
              }}
            >
              <ToggleGroupItem value="price">{m.sort_price()}</ToggleGroupItem>
              <ToggleGroupItem value="distance">
                {m.sort_distance()}
              </ToggleGroupItem>
            </ToggleGroup>
            <Button
              variant="secondary"
              className="h-11"
              onClick={() => void setSearch({ tab: 'regions' }, { push: true })}
            >
              <IconMap data-icon="inline-start" />
              {m.tab_regions()}
            </Button>
          </div>
          {!nearby ? (
            <div className="-mx-3">
              <RowSkeletons count={8} />
            </div>
          ) : (
            !rows.length && <Nothing />
          )}
        </div>
      }
    >
      {(candidate) => (
        <div
          onPointerEnter={() => setPointed(candidate.station.id)}
          onPointerLeave={() => setPointed(null)}
        >
          <CandidateRow
            candidate={candidate}
            median={nearby?.range?.median}
            best={candidate === cheapest}
          />
        </div>
      )}
    </RowList>
  )
}

/** Nobody here sells that: offer everywhere else. */
export function Nothing() {
  const setSearch = useSetSearch()
  return (
    <div className="grid justify-items-start gap-3 py-2">
      <p className="text-muted-foreground">{m.list_none()}</p>
      <Button
        variant="secondary"
        onClick={() => {
          setFound({})
          void setSearch({ city: undefined, region: undefined })
          moveMap(QUEBEC_BOUNDS)
        }}
      >
        {m.whole_province()}
      </Button>
    </div>
  )
}
