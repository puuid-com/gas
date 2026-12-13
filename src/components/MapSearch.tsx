import { useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { UseQueryResult } from '@tanstack/react-query'
import { useSelector } from '@tanstack/react-store'
import { useDebouncedValue } from '@tanstack/react-pacer'
import { rankItem, rankings } from '@tanstack/match-sorter-utils'
import { Command as CommandPrimitive } from 'cmdk'
import { useMap } from 'react-map-gl/maplibre'
import {
  IconBuildingCommunity,
  IconGasStation,
  IconLayoutSidebar,
  IconList,
  IconLoader2,
  IconMapPin,
  IconX,
} from '@tabler/icons-react'
import { Logo } from '#/components/AppHeader'
import { AppMenu } from '#/components/AppMenu'
import { MAP_ID } from '#/components/map/StationMap'
import { frameCity } from '#/components/map/use-map-camera'
import { SavedPlaces, useHasSavedPlaces } from '#/components/SavedPlaces'
import { Button } from '#/components/ui/button'
import {
  Command,
  CommandGroup,
  CommandItem,
  CommandList,
} from '#/components/ui/command'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useCities, useCity, useStations } from '#/hooks/use-stations'
import { useTripActions } from '#/hooks/use-trip'
import { findCities, isListedCity } from '#/lib/cities'
import { formatPrice } from '#/lib/format'
import { distanceKm } from '#/lib/geo'
import { stationTitle, stationsCount } from '#/lib/i18n'
import { placesQueryOptions } from '#/lib/trip.query'
import { cn } from '#/lib/utils'
import { locationStore, setFollow } from '#/stores/location'
import { mapPadding, mapStore, setPanelOpen, setPlace } from '#/stores/map'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { City } from '#/lib/cities'
import type { LngLat } from '#/lib/geo'
import type { Place } from '#/lib/places'
import type { Station } from '#/lib/stations'

const STATIONS_SHOWN = 4
const CITIES_SHOWN = 4
/** Close enough to read a town's stations, far enough to see them all. */
const PLACE_ZOOM = 12

/**
 * Stations matching every word, nearest to `near` first. `byName` says a brand
 * or name matched, not just a street: "costco" means the stations, while
 * "sherbrooke" more likely means the city than rue Sherbrooke.
 */
function findStations(
  stations: ReadonlyArray<Station>,
  text: string,
  near: LngLat | null,
) {
  const words = text.split(/\s+/)
  const matches = (haystack: string) =>
    words.every(
      (word) =>
        rankItem(haystack, word, { threshold: rankings.CONTAINS }).passed,
    )
  const names = (s: Station) => `${stationTitle(s)} ${s.name}`
  const hits = stations.filter((s) =>
    matches(`${names(s)} ${s.address} ${s.postalCode}`),
  )
  if (near) {
    const far = new Map(hits.map((s) => [s, distanceKm(near, s)]))
    hits.sort((a, b) => far.get(a)! - far.get(b)!)
  }
  const shown = hits.slice(0, STATIONS_SHOWN)
  return { hits: shown, byName: shown.some((s) => matches(names(s))) }
}

/**
 * The map's search bar: pick a city to see only its stations, an address to
 * move the map there, or a station to open it. Before anything is typed it
 * offers the addresses navigated to before, one tap from a trip. Also carries
 * the list toggle and the menu.
 */
export function MapSearch({
  onOpenList,
  className,
}: {
  /** Phones: open the full-screen list. */
  onOpenList: () => void
  className?: string
}) {
  const map = useMap()[MAP_ID]
  const setSearch = useSetSearch()
  const { setDestination } = useTripActions()
  const city = useCity()
  const fix = useSelector(locationStore, (s) => s.fix)
  const place = useSelector(mapStore, (s) => s.place)
  const inputRef = useRef<HTMLInputElement>(null)
  // null while not editing, so the bar shows the place it went to.
  const [query, setQuery] = useState<string | null>(null)
  const [focused, setFocused] = useState(false)
  const [debounced] = useDebouncedValue(query ?? '', { wait: 250 })
  const places = useQuery(placesQueryOptions(debounced, getLocale(), fix))

  const text = (query ?? '').trim()
  const searching = text.length >= 2
  /** What the bar shows when it isn't being edited. */
  const current = city?.name ?? place?.name ?? ''

  const done = () => {
    setQuery(null)
    inputRef.current?.blur()
  }

  const showCity = (target: City) => {
    done()
    // Picking the same city again brings the map back to it.
    if (map && target.id === city?.id) frameCity(map, target)
    setPlace(null)
    setFollow(false)
    setSearch(
      {
        city: target.id,
        region: undefined,
        station: undefined,
        to: undefined,
        toName: undefined,
        from: undefined,
        fromName: undefined,
        view: 'map',
      },
      { push: true },
    )
  }

  const goToPlace = (target: Place) => {
    done()
    setPlace({
      lng: target.lng,
      lat: target.lat,
      name: target.name,
      detail: target.detail,
    })
    setFollow(false)
    setSearch({
      station: undefined,
      region: undefined,
      city: undefined,
      view: 'map',
    })
    map?.flyTo({
      center: [target.lng, target.lat],
      zoom: PLACE_ZOOM,
      padding: mapPadding(),
      duration: 1200,
    })
  }

  const openStation = (station: Station) => {
    done()
    setSearch({
      station: station.id,
      view: 'map',
      // Elsewhere, the station would open without its pin on the map.
      ...(city && !city.stations.includes(station) && { city: undefined }),
    })
  }

  /** A saved address is somewhere to drive to: go straight to the trip. */
  const tripTo = (target: Place) => {
    done()
    setPlace(null)
    setDestination(target)
  }

  return (
    <Command
      shouldFilter={false}
      loop
      className={cn(
        'relative size-auto overflow-visible bg-transparent',
        className,
      )}
    >
      <div className="flex h-12 items-center border bg-background pr-1 pl-3 shadow-lg shadow-black/10 focus-within:border-ring">
        <Logo />
        <CommandPrimitive.Input
          ref={inputRef}
          aria-label={m.search_map_placeholder()}
          placeholder={m.search_map_placeholder()}
          value={query ?? current}
          onValueChange={setQuery}
          onFocus={(e) => {
            setFocused(true)
            // Coming back to the window refocuses the field: keep the draft.
            if (query != null) return
            setQuery(current)
            const input = e.currentTarget
            requestAnimationFrame(() => input.select())
          }}
          onBlur={() => {
            setFocused(false)
            if (document.hasFocus()) setQuery(null)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') inputRef.current?.blur()
          }}
          className="h-full min-w-0 flex-1 truncate bg-transparent px-3 text-sm outline-none placeholder:text-muted-foreground"
        />
        {focused && places.isFetching && (
          <IconLoader2 className="mx-2 size-4 shrink-0 animate-spin text-muted-foreground" />
        )}
        {(current || text) && (
          <Button
            variant="ghost"
            size="icon"
            className="size-10"
            aria-label={m.search_clear()}
            // Keep focus in the field so clearing doesn't close the keyboard.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              setPlace(null)
              if (city) setSearch({ city: undefined })
              setQuery(focused ? '' : null)
            }}
          >
            <IconX />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="size-10 lg:hidden"
          aria-label={m.view_list()}
          onClick={onOpenList}
        >
          <IconList />
        </Button>
        <PanelToggle />
        <AppMenu className="size-10" />
      </div>

      {focused && !searching && <SavedResults onSelect={tripTo} />}

      {focused && searching && (
        <SearchResults
          text={text}
          draft={query ?? ''}
          debounced={debounced}
          places={places}
          onCity={showCity}
          onPlace={goToPlace}
          onStation={openStation}
        />
      )}
    </Command>
  )
}

/** Wide screens: show or hide the floating list. */
function PanelToggle() {
  const panelOpen = useSelector(mapStore, (s) => s.panelOpen)
  return (
    <Button
      variant="ghost"
      size="icon"
      className="hidden size-10 lg:inline-flex"
      aria-label={panelOpen ? m.panel_hide() : m.panel_show()}
      aria-pressed={panelOpen}
      onClick={() => setPanelOpen(!panelOpen)}
    >
      <IconLayoutSidebar />
    </Button>
  )
}

function SavedResults({ onSelect }: { onSelect: (place: Place) => void }) {
  const hasSaved = useHasSavedPlaces()
  if (!hasSaved) return null
  return (
    <CommandList
      onMouseDown={(e) => e.preventDefault()}
      className="absolute inset-x-0 top-full z-30 mt-1 max-h-[min(26rem,60dvh)] border bg-popover shadow-lg shadow-black/10"
    >
      <CommandGroup heading={m.search_saved()}>
        <SavedPlaces onSelect={onSelect} />
      </CommandGroup>
    </CommandList>
  )
}

/** Cities, places and stations matching the search, as the bar's dropdown. */
function SearchResults({
  text,
  draft,
  debounced,
  places,
  onCity,
  onPlace,
  onStation,
}: {
  text: string
  /** The field as typed, and as last sent to the place search. */
  draft: string
  debounced: string
  places: UseQueryResult<Array<Place>>
  onCity: (city: City) => void
  onPlace: (place: Place) => void
  onStation: (station: Station) => void
}) {
  const map = useMap()[MAP_ID]
  const { stations } = useStations()
  const cities = useCities()
  const fix = useSelector(locationStore, (s) => s.fix)
  const found = useMemo(() => {
    const center = map?.getCenter()
    return findStations(stations, text, fix ?? center ?? null)
  }, [stations, text, fix, map])
  const stationHits = found.hits
  const cityHits = useMemo(
    () => findCities(cities.values(), text, CITIES_SHOWN),
    [cities, text],
  )
  const placeHits = (places.data ?? []).filter(
    (hit) => !isListedCity(hit, cityHits),
  )
  const settled = !places.isFetching && draft === debounced
  const empty =
    cityHits.length === 0 && stationHits.length === 0 && placeHits.length === 0

  return (
    <CommandList
      // Keep focus in the input so a tap selects before blur closes the list.
      onMouseDown={(e) => e.preventDefault()}
      className="absolute inset-x-0 top-full z-30 mt-1 max-h-[min(26rem,60dvh)] border bg-popover shadow-lg shadow-black/10 **:[[cmdk-list-sizer]]:flex **:[[cmdk-list-sizer]]:flex-col"
    >
      <CityResults cities={cityHits} onSelect={onCity} />
      <PlaceResults places={placeHits} onSelect={onPlace} />
      <StationResults
        stations={stationHits}
        first={found.byName && cityHits.length === 0}
        onSelect={onStation}
      />
      {empty && !settled && (
        <p className="px-3 py-3 text-xs text-muted-foreground">
          {m.places_searching()}
        </p>
      )}
      {empty && settled && (
        <p className="px-3 py-3 text-xs text-muted-foreground">
          {places.isError ? m.places_failed() : m.no_results()}
        </p>
      )}
    </CommandList>
  )
}

function CityResults({
  cities,
  onSelect,
}: {
  cities: Array<City>
  onSelect: (city: City) => void
}) {
  if (cities.length === 0) return null
  return (
    <CommandGroup heading={m.search_cities()}>
      {cities.map((hit) => (
        <CommandItem
          key={hit.id}
          value={`city:${hit.id}`}
          onSelect={() => onSelect(hit)}
          className="py-2"
        >
          <IconBuildingCommunity className="text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm">{hit.name}</div>
            <div className="truncate text-xs text-muted-foreground">
              {hit.region}
            </div>
          </div>
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {stationsCount(hit.stations.length)}
          </span>
        </CommandItem>
      ))}
    </CommandGroup>
  )
}

function PlaceResults({
  places,
  onSelect,
}: {
  places: Array<Place>
  onSelect: (place: Place) => void
}) {
  if (places.length === 0) return null
  return (
    <CommandGroup heading={m.search_places()}>
      {places.map((hit) => (
        <CommandItem
          key={hit.id}
          value={`place:${hit.id}`}
          onSelect={() => onSelect(hit)}
          className="py-2"
        >
          <IconMapPin className="text-muted-foreground" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm">{hit.name}</div>
            {hit.detail && (
              <div className="truncate text-xs text-muted-foreground">
                {hit.detail}
              </div>
            )}
          </div>
        </CommandItem>
      ))}
    </CommandGroup>
  )
}

function StationResults({
  stations,
  first,
  onSelect,
}: {
  stations: Array<Station>
  /** Above the places: the search names a station, not somewhere to go. */
  first: boolean
  onSelect: (station: Station) => void
}) {
  const { fuel } = useAppSearch()
  const locale = getLocale()
  if (stations.length === 0) return null
  return (
    <CommandGroup
      heading={m.tab_stations()}
      className={first ? 'order-first' : undefined}
    >
      {stations.map((station) => {
        const price = station.prices[fuel]
        return (
          <CommandItem
            key={station.id}
            value={`station:${station.id}`}
            onSelect={() => onSelect(station)}
            className="py-2"
          >
            <IconGasStation className="text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm">{stationTitle(station)}</div>
              <div className="truncate text-xs text-muted-foreground">
                {station.address}
              </div>
            </div>
            {price != null && (
              <span className="shrink-0 text-sm font-semibold tabular-nums">
                {formatPrice(price, locale)}
              </span>
            )}
          </CommandItem>
        )
      })}
    </CommandGroup>
  )
}
