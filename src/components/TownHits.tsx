import { IconBuildingCommunity, IconMap } from '@tabler/icons-react'
import { Hit } from '#/components/SearchDialog'
import { CommandGroup } from '#/components/ui/command'
import { getCities } from '#/hooks/use-stations'
import { findCities } from '#/lib/cities'
import { searchKey } from '#/lib/history'
import { stationsCount } from '#/lib/i18n'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { Station } from '#/lib/stations'
import type { PlaceRef } from '#/lib/today'

const TOWNS_SHOWN = 6

/** The towns a search names, and the regions; all of those to start with. */
export function TownHits({
  stations,
  query,
  onPick,
}: {
  stations: ReadonlyArray<Station>
  query: string
  onPick: (place: PlaceRef) => void
}) {
  const key = searchKey(query.trim())
  const towns = key
    ? findCities(getCities(stations).values(), query, TOWNS_SHOWN)
    : []
  const isNamed = (region: string) => searchKey(region).includes(key)
  const regions = [...new Set(stations.map((s) => s.region))]
    .filter(isNamed)
    .sort((a, b) => a.localeCompare(b, getLocale()))
  return (
    <>
      {towns.length > 0 && (
        <CommandGroup heading={m.search_cities()}>
          {towns.map((town) => (
            <Hit
              key={town.id}
              value={`city:${town.id}`}
              icon={IconBuildingCommunity}
              name={town.name}
              detail={town.region}
              aside={
                <span className="shrink-0 text-[13px] text-muted-foreground">
                  {stationsCount(town.stations.length)}
                </span>
              }
              onSelect={() => onPick({ city: town.id })}
            />
          ))}
        </CommandGroup>
      )}
      {regions.length > 0 && (
        <CommandGroup heading={m.history_regions()}>
          {regions.map((region) => (
            <Hit
              key={region}
              value={`region:${region}`}
              icon={IconMap}
              name={region}
              onSelect={() => onPick({ region })}
            />
          ))}
        </CommandGroup>
      )}
    </>
  )
}
