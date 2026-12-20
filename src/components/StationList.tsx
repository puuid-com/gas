import { useEffect, useMemo, useRef, useState } from 'react'
import { useSelector } from '@tanstack/react-store'
import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  filterFn_equals,
  globalFilteringFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { useVirtualizer } from '@tanstack/react-virtual'
import { rankItem, rankings } from '@tanstack/match-sorter-utils'
import { IconSearch, IconX } from '@tabler/icons-react'
import type {
  ColumnFiltersState,
  FilterFn,
  SortingState,
} from '@tanstack/react-table'

import { StationRow, StationRowSkeleton } from '#/components/StationRow'
import { Skeleton } from '#/components/ui/skeleton'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { getFuelStats } from '#/hooks/use-stations'
import type { City } from '#/lib/cities'
import { PriceRange } from '#/components/PriceRange'
import { medianGap, priceRange } from '#/lib/pricing'
import { FUELS } from '#/lib/stations'
import { cn } from '#/lib/utils'
import { distanceKm } from '#/lib/geo'
import { fuelLabel, stationTitle, stationsCount } from '#/lib/i18n'
import { locateOnce, locationStore } from '#/stores/location'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { Station } from '#/lib/stations'

interface ListRow {
  station: Station
  /** undefined (not null) so `sortUndefined: 'last'` keeps unpriced rows at the end. */
  price: number | undefined
  distance: number | undefined
  region: string
  search: string
}

/** Every word must appear somewhere, ignoring case and accents. */
const allWords: FilterFn<any, any> = (row, columnId, value: string) => {
  const haystack = String(row.getValue(columnId))
  return value
    .trim()
    .split(/\s+/)
    .every(
      (word) =>
        rankItem(haystack, word, { threshold: rankings.CONTAINS }).passed,
    )
}

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: { equals: filterFn_equals, allWords },
})

const helper = createColumnHelper<typeof features, ListRow>()
const columns = helper.columns([
  helper.accessor('price', {
    sortUndefined: 'last',
    enableGlobalFilter: false,
  }),
  helper.accessor('distance', {
    sortUndefined: 'last',
    enableGlobalFilter: false,
  }),
  helper.accessor('region', { filterFn: 'equals', enableGlobalFilter: false }),
  helper.accessor('search', { enableGlobalFilter: true }),
])

type SortKey = 'price' | 'distance'

const SORTS: Record<SortKey, SortingState> = {
  price: [
    { id: 'price', desc: false },
    { id: 'distance', desc: false },
  ],
  distance: [
    { id: 'distance', desc: false },
    { id: 'price', desc: false },
  ],
}

const ALL = '__all'
const ROW_HEIGHT = 65

function CityFilter({ city }: { city?: City | null }) {
  const { city: cityId, to } = useAppSearch()
  const setSearch = useSetSearch()
  if (!cityId || to || city === null) return null
  if (!city) return <Skeleton className="h-7 w-20" />
  return (
    <Button
      variant="secondary"
      size="sm"
      className="min-w-0 max-w-full shrink px-1.5"
      onClick={() => setSearch({ city: undefined })}
    >
      <span className="truncate">{city.name}</span>
      <IconX data-icon="inline-end" />
      <span className="sr-only">{m.city_clear()}</span>
    </Button>
  )
}

export function StationList({
  stations,
  city,
}: {
  stations?: ReadonlyArray<Station>
  city?: City | null
}) {
  // Table reads go through builder methods on a stable instance; opt this
  // component out of compiler memoization so the row model stays live.
  'use no memo'
  const { fuel, region, station: selected, view } = useAppSearch()
  const setSearch = useSetSearch()
  const stats = stations && getFuelStats(stations, fuel)
  const fix = useSelector(locationStore, (s) => s.fix)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortKey>('price')
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Phones reach this list from the map's search bar: start typing right away.
  const focusSearch = view === 'list' && !!stations
  useEffect(() => {
    if (focusSearch) inputRef.current?.focus()
  }, [focusSearch])

  const data = useMemo<Array<ListRow>>(
    () =>
      (city?.stations ?? stations ?? []).map((s) => ({
        station: s,
        price: s.prices[fuel] ?? undefined,
        distance: fix ? distanceKm(fix, s) : undefined,
        region: s.region,
        search: `${stationTitle(s)} ${s.name} ${s.address} ${s.postalCode}`,
      })),
    [city, stations, fuel, fix],
  )

  const columnFilters = useMemo<ColumnFiltersState>(
    () => (region && !city ? [{ id: 'region', value: region }] : []),
    [region, city],
  )

  const effectiveSort: SortKey =
    sort === 'distance' && fix ? 'distance' : 'price'
  const table = useTable({
    features,
    columns,
    data,
    state: {
      sorting: SORTS[effectiveSort],
      globalFilter: query,
      columnFilters,
    },
    globalFilterFn: 'allWords',
    getRowId: (row) => row.station.id,
  })
  const rows = table.getRowModel().rows
  const range = useMemo(
    () => priceRange(rows.map((row) => row.original.price)),
    [rows],
  )

  const extent =
    range &&
    Math.max(
      -medianGap(range.min, range.median),
      medianGap(range.max, range.median),
    )

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ROW_HEIGHT,
    getItemKey: (index) => rows[index].id,
    overscan: 8,
  })

  const regionNames = stats
    ? [...stats.byRegion.keys()].sort((a, b) => a.localeCompare(b, getLocale()))
    : []

  return (
    <div className="flex min-h-0 flex-1 flex-col [--prices:repeat(3,3.5rem)_4rem] 2xl:[--prices:repeat(3,4rem)_5rem]">
      <div className="flex flex-col gap-2.5 border-b p-3 lg:p-4">
        <div className="relative">
          <IconSearch className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={m.search_placeholder()}
            aria-label={m.search_placeholder()}
            className="h-11 pl-8 text-base lg:h-9 md:text-sm"
          />
        </div>
        <div className="flex items-center gap-2">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            spacing={0}
            value={effectiveSort}
            aria-label={m.sort_label()}
            onValueChange={async (value) => {
              if (!value) return
              if (value === 'distance' && !fix && !(await locateOnce())) return
              setSort(value as SortKey)
            }}
          >
            <ToggleGroupItem
              value="price"
              className="h-11 px-3 text-sm lg:h-9 lg:text-[13px] data-[state=on]:bg-foreground data-[state=on]:text-background"
            >
              {m.sort_price()}
            </ToggleGroupItem>
            <ToggleGroupItem
              value="distance"
              className="h-11 px-3 text-sm lg:h-9 lg:text-[13px] data-[state=on]:bg-foreground data-[state=on]:text-background"
            >
              {m.sort_distance()}
            </ToggleGroupItem>
          </ToggleGroup>
          <Select
            value={region ?? ALL}
            onValueChange={(value) =>
              setSearch({
                region: value === ALL ? undefined : value,
                city: undefined,
              })
            }
          >
            <SelectTrigger
              size="sm"
              aria-label={m.history_region()}
              className="min-w-0 flex-1 text-sm data-[size=sm]:h-11 lg:text-[13px] lg:data-[size=sm]:h-9"
            >
              <SelectValue>{region ?? m.all_regions()}</SelectValue>
            </SelectTrigger>
            <SelectContent position="popper" align="end">
              <SelectItem value={ALL}>{m.all_regions()}</SelectItem>
              {regionNames.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {(range || !stations) && (
          <PriceRange
            range={range}
            className="mt-1 hidden divide-x lg:grid [&>div:not(:first-child)]:pl-4"
          />
        )}
      </div>
      <div className="flex shrink-0 items-center gap-2 border-b bg-muted/40 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2 lg:flex-col lg:items-start lg:gap-1">
          {stations ? (
            <p className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {stationsCount(rows.length)}
            </p>
          ) : (
            <div className="flex h-4 items-center">
              <Skeleton className="h-3 w-18" />
            </div>
          )}
          <CityFilter city={city} />
        </div>
        <div className="ml-auto hidden shrink-0 grid-cols-(--prices) text-center text-xs text-muted-foreground lg:grid">
          {FUELS.map((f) => (
            <span
              key={f}
              className={cn(fuel === f && 'font-semibold text-foreground')}
            >
              {fuelLabel(f)}
            </span>
          ))}
          <span className="text-right">{m.vs_median()}</span>
        </div>
        <span className="ml-auto text-xs text-muted-foreground lg:hidden">
          ¢/L
        </span>
      </div>

      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
      >
        {!stats ? (
          <div className="h-full overflow-hidden">
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i} className="border-b">
                <StationRowSkeleton compare />
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">{m.no_results()}</p>
        ) : (
          <div
            className="relative"
            style={{ height: virtualizer.getTotalSize() }}
          >
            {virtualizer.getVirtualItems().map((item) => {
              const row = rows[item.index].original
              return (
                <div
                  key={item.key}
                  data-index={item.index}
                  ref={virtualizer.measureElement}
                  className="absolute inset-x-0 top-0 border-b"
                  style={{ transform: `translateY(${item.start}px)` }}
                >
                  <StationRow
                    station={row.station}
                    compare={fuel}
                    median={range?.median}
                    extent={extent ?? undefined}
                    subtitle={city ? row.station.address : undefined}
                    price={row.price ?? null}
                    tier={stats.ranks.get(row.station.id)?.tier ?? -1}
                    star={stats.ranks.get(row.station.id)?.regionCheapest}
                    distanceKm={row.distance ?? null}
                    onSelect={(id) => setSearch({ station: id, view: 'map' })}
                    className={
                      row.station.id === selected ? 'bg-muted' : undefined
                    }
                  />
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
