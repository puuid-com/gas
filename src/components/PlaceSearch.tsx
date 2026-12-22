import { useState } from 'react'
import { useDebouncedValue } from '@tanstack/react-pacer'
import { useQuery } from '@tanstack/react-query'
import {
  IconCurrentLocation,
  IconGasStation,
  IconMap,
} from '@tabler/icons-react'
import { Hit, SearchDialog } from '#/components/SearchDialog'
import { TownHits } from '#/components/TownHits'
import { CommandGroup } from '#/components/ui/command'
import { useStationFeed } from '#/hooks/use-stations'
import { QUEBEC, searchKey } from '#/lib/history'
import { stationSearchQueryOptions } from '#/lib/history.query'
import { addressOf } from '#/lib/i18n'
import { m } from '#/paraglide/messages'
import type { DialogState } from '#/components/LazyDialog'
import type { PickedPlace } from '#/components/PlacePicker'

const STATIONS_SHOWN = 8

/** One search for everywhere prices are kept: towns, regions and stations. */
export default function PlaceSearch({
  onPick,
  stations: withStations,
  ...dialog
}: DialogState & {
  onPick: (place?: PickedPlace) => void
  stations: boolean
}) {
  const feed = useStationFeed()
  const [query, setQuery] = useState('')
  const [debounced] = useDebouncedValue(query, { wait: 250 })
  const found = useQuery({
    ...stationSearchQueryOptions(debounced),
    ...(!withStations && { enabled: false }),
  })

  const key = searchKey(query.trim())
  const stations =
    withStations && key.length >= 2
      ? (found.data ?? []).slice(0, STATIONS_SHOWN)
      : []

  return (
    <SearchDialog
      {...dialog}
      title={m.place_title()}
      placeholder={withStations ? m.place_search_station() : m.place_search()}
      query={query}
      onQuery={setQuery}
      searching={
        feed.isPending ||
        (withStations && (found.isFetching || query !== debounced))
      }
    >
      {!key && (
        <CommandGroup>
          {!withStations && (
            <Hit
              value="near-me"
              icon={IconCurrentLocation}
              iconClassName="text-user"
              name={m.place_near_me()}
              onSelect={() => onPick()}
            />
          )}
          <Hit
            value="quebec"
            icon={IconMap}
            name={m.whole_province()}
            onSelect={() => onPick({ region: QUEBEC })}
          />
        </CommandGroup>
      )}
      <TownHits
        stations={feed.data?.stations ?? []}
        query={query}
        onPick={onPick}
      />
      {stations.length > 0 && (
        <CommandGroup heading={m.tab_stations()}>
          {stations.map((s) => (
            <Hit
              key={s.id}
              value={`station:${s.id}`}
              icon={IconGasStation}
              name={s.brand ?? s.name}
              detail={addressOf(s)}
              onSelect={() => onPick({ station: s.id })}
            />
          ))}
        </CommandGroup>
      )}
    </SearchDialog>
  )
}
