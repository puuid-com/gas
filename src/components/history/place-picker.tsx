import { useState } from 'react'
import { useDebouncedValue } from '@tanstack/react-pacer'
import { useQuery } from '@tanstack/react-query'
import {
  IconBuildingCommunity,
  IconGasStation,
  IconMap,
  IconSearch,
  IconSelector,
} from '@tabler/icons-react'
import { Button } from '#/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '#/components/ui/command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '#/components/ui/popover'
import { useHistorySearch, usePickPlace } from '#/hooks/use-history-search'
import { findCities, groupCities } from '#/lib/cities'
import { searchKey } from '#/lib/history'
import { stationSearchQueryOptions } from '#/lib/history.query'
import { stationsQueryOptions } from '#/lib/stations.query'
import { m } from '#/paraglide/messages'
import type { StationsData } from '#/lib/stations'

const CITIES_SHOWN = 6
const STATIONS_SHOWN = 8

const selectCities = (data: StationsData) => groupCities(data.stations)

/** One search for everywhere prices are kept: Quebec, regions, cities, stations. */
export function PlacePicker({
  name,
  regions,
}: {
  /** The place being shown. */
  name: string
  regions: ReadonlyArray<string>
}) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          aria-label={`${m.history_place()}: ${name}`}
          className="h-9 w-full justify-between text-[13px] sm:w-72"
        >
          <IconSearch className="text-muted-foreground" />
          <span className="flex-1 truncate text-left">{name}</span>
          <IconSelector className="text-muted-foreground" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] min-w-72 p-0"
      >
        <PlaceResults regions={regions} onDone={() => setOpen(false)} />
      </PopoverContent>
    </Popover>
  )
}

function PlaceResults({
  regions,
  onDone,
}: {
  regions: ReadonlyArray<string>
  onDone: () => void
}) {
  const { region, city, station } = useHistorySearch()
  const pickPlace = usePickPlace()
  const [query, setQuery] = useState('')
  const [debounced] = useDebouncedValue(query, { wait: 250 })
  const cities = useQuery({ ...stationsQueryOptions, select: selectCities })
  const stations = useQuery(stationSearchQueryOptions(debounced))

  const key = searchKey(query.trim())
  const matches = (name: string) => searchKey(name).includes(key)
  const regionHits = regions.filter(matches)
  const cityHits =
    key && cities.data
      ? findCities(cities.data.values(), query, CITIES_SHOWN)
      : []
  const stationHits =
    key.length >= 2 ? (stations.data ?? []).slice(0, STATIONS_SHOWN) : []
  const settled =
    !cities.isPending && !stations.isFetching && query === debounced

  const pick = (place: Parameters<typeof pickPlace>[0]) => {
    void pickPlace(place)
    onDone()
  }

  return (
    <Command shouldFilter={false}>
      <CommandInput
        value={query}
        onValueChange={setQuery}
        placeholder={m.history_place_search()}
      />
      <CommandList aria-busy={!settled} className="min-h-16">
        <CommandEmpty>
          {settled ? m.no_results() : m.places_searching()}
        </CommandEmpty>
        {!key && (
          <CommandItem
            value="quebec"
            data-checked={!region && !city && !station}
            onSelect={() => pick({})}
          >
            <IconMap className="text-muted-foreground" />
            {m.whole_province()}
          </CommandItem>
        )}
        {cityHits.length > 0 && (
          <CommandGroup heading={m.search_cities()}>
            {cityHits.map((hit) => (
              <CommandItem
                key={hit.id}
                value={`city:${hit.id}`}
                onSelect={() => pick({ city: hit.id })}
              >
                <IconBuildingCommunity className="text-muted-foreground" />
                <span className="truncate">{hit.name}</span>
                <span className="truncate text-muted-foreground">
                  {hit.region}
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {regionHits.length > 0 && (
          <CommandGroup heading={m.history_regions()}>
            {regionHits.map((r) => (
              <CommandItem
                key={r}
                value={`region:${r}`}
                data-checked={r === region && !city && !station}
                onSelect={() => pick({ region: r })}
              >
                <IconMap className="text-muted-foreground" />
                <span className="truncate">{r}</span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {stationHits.length > 0 && (
          <CommandGroup heading={m.tab_stations()}>
            {stationHits.map((s) => (
              <CommandItem
                key={s.id}
                value={`station:${s.id}`}
                onSelect={() => pick({ station: s.id })}
              >
                <IconGasStation className="text-muted-foreground" />
                <span className="min-w-0">
                  <span className="block truncate">{s.brand ?? s.name}</span>
                  <span className="block truncate text-muted-foreground">
                    {s.address}
                  </span>
                </span>
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </Command>
  )
}
