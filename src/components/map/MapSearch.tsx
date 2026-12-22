import { useState } from 'react'
import {
  IconCurrentLocation,
  IconGasStation,
  IconMap,
} from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { AddressHits, SavedHits, useAddresses } from '#/components/AddressHits'
import { PumpPrice } from '#/components/PumpPrice'
import { Hit, SearchDialog } from '#/components/SearchDialog'
import { TownHits } from '#/components/TownHits'
import { CommandGroup } from '#/components/ui/command'
import {
  useAppSearch,
  useOpenStation,
  useSetSearch,
} from '#/hooks/use-app-search'
import { useNearMe } from '#/hooks/use-near-me'
import { getCities, useStations } from '#/hooks/use-stations'
import { findCities, isListedCity } from '#/lib/cities'
import { around, boundsOf, distanceKm, inBounds } from '#/lib/geo'
import { addressOf, stationsCount, stationTitle } from '#/lib/i18n'
import { nearKm } from '#/lib/pricing'
import { isNamed, matchStations } from '#/lib/station-search'
import { locationStore } from '#/stores/location'
import { QUEBEC_BOUNDS, mapStore, moveMap, setFound } from '#/stores/map'
import { m } from '#/paraglide/messages'
import type { DialogState } from '#/components/LazyDialog'
import type { Place } from '#/lib/places'
import type { Station } from '#/lib/stations'

const STATIONS_SHOWN = 4

/** Anywhere the map can go: a town, an address, a station or all of a brand. */
export default function MapSearch(dialog: DialogState) {
  const { stations } = useStations()
  const setSearch = useSetSearch()
  const openStation = useOpenStation()
  const nearMe = useNearMe()
  const [query, setQuery] = useState('')
  const addresses = useAddresses(query)

  const text = query.trim()
  const typed = text.length >= 2
  const towns = typed ? findCities(getCities(stations).values(), text, 6) : []
  const found = typed ? matchStations(stations, text) : []
  // "costco" means the stations; "sherbrooke" the town before its streets.
  const named = !towns.length && found.some((s) => isNamed(s, text))

  const close = () => dialog.onOpenChange(false)
  /** The list keeps to what's found; whatever it was about before goes. */
  const goTo = (
    place: { city?: string; region?: string },
    onlyThese: Parameters<typeof setFound>[0] = {},
  ) => {
    close()
    setFound(onlyThese)
    void setSearch(
      {
        city: undefined,
        region: undefined,
        station: undefined,
        tab: 'stations',
        ...place,
      },
      { push: true },
    )
  }
  const goToAddress = (place: Place) => {
    goTo({}, { place })
    moveMap(around(place, nearKm(stations, place)))
  }
  const showNamed = () => {
    goTo({}, { words: text })
    const { bounds } = mapStore.state
    // None in view: back up until there are some.
    if (!bounds || !found.some((s) => inBounds(s, bounds)))
      moveMap(boundsOf(found) ?? QUEBEC_BOUNDS)
  }

  const stationHits = found.length > 0 && (
    <StationHits
      found={found}
      onOpen={(station) => {
        close()
        void openStation(station.id)
      }}
      all={
        named &&
        found.length > 1 && (
          <Hit
            value="named"
            icon={IconGasStation}
            name={m.search_named({ words: text })}
            aside={
              <span className="shrink-0 text-[13px] text-muted-foreground">
                {stationsCount(found.length)}
              </span>
            }
            onSelect={showNamed}
          />
        )
      }
    />
  )

  return (
    <SearchDialog
      {...dialog}
      title={m.place_title()}
      placeholder={m.search_map_placeholder()}
      query={query}
      onQuery={setQuery}
      searching={addresses.searching}
      empty={addresses.failed ? m.places_failed() : undefined}
    >
      {!text && (
        <>
          <CommandGroup>
            <Hit
              value="near-me"
              icon={IconCurrentLocation}
              iconClassName="text-user"
              name={m.place_near_me()}
              onSelect={() => {
                close()
                void nearMe()
              }}
            />
            <Hit
              value="quebec"
              icon={IconMap}
              name={m.whole_province()}
              onSelect={() => {
                goTo({})
                moveMap(QUEBEC_BOUNDS)
              }}
            />
          </CommandGroup>
          <SavedHits onPick={goToAddress} />
        </>
      )}
      {named && stationHits}
      {text && <TownHits stations={stations} query={text} onPick={goTo} />}
      <AddressHits
        places={addresses.hits.filter((hit) => !isListedCity(hit, towns))}
        onPick={goToAddress}
      />
      {!named && stationHits}
    </SearchDialog>
  )
}

/** The closest stations it could be, and all of them at once for a brand. */
function StationHits({
  found,
  onOpen,
  all,
}: {
  found: ReadonlyArray<Station>
  onOpen: (station: Station) => void
  all: React.ReactNode
}) {
  const { fuel } = useAppSearch()
  const fix = useSelector(locationStore, (s) => s.fix)
  const bounds = useSelector(mapStore, (s) => s.bounds)
  const from =
    fix ??
    (bounds && {
      lng: (bounds[0][0] + bounds[1][0]) / 2,
      lat: (bounds[0][1] + bounds[1][1]) / 2,
    })
  const closest = (
    from
      ? [...found].sort((a, b) => distanceKm(from, a) - distanceKm(from, b))
      : found
  ).slice(0, STATIONS_SHOWN)
  return (
    <CommandGroup heading={m.tab_stations()}>
      {all}
      {closest.map((station) => {
        const price = station.prices[fuel]
        return (
          <Hit
            key={station.id}
            value={`station:${station.id}`}
            icon={IconGasStation}
            name={stationTitle(station)}
            detail={addressOf(station)}
            aside={
              price != null && <PumpPrice price={price} className="text-xl" />
            }
            onSelect={() => onOpen(station)}
          />
        )
      })}
    </CommandGroup>
  )
}
