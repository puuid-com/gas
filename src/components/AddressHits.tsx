import { useDebouncedValue } from '@tanstack/react-pacer'
import { useQuery } from '@tanstack/react-query'
import { IconHistory, IconMapPin, IconX } from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { Hit } from '#/components/SearchDialog'
import { Button } from '#/components/ui/button'
import { CommandGroup } from '#/components/ui/command'
import { placesQueryOptions } from '#/lib/trip.query'
import { locationStore } from '#/stores/location'
import { forgetPlace, placesStore, savedAsPlace } from '#/stores/places'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { Place } from '#/lib/places'

/** Too short to be an address. */
const MIN_LENGTH = 2

/** Addresses matching what was typed, once typing pauses. */
export function useAddresses(query: string) {
  const fix = useSelector(locationStore, (s) => s.fix)
  const [settled] = useDebouncedValue(query, { wait: 250 })
  const found = useQuery(placesQueryOptions(settled, getLocale(), fix))
  const asked = query.trim().length >= MIN_LENGTH
  return {
    hits: (asked && found.data) || [],
    searching: asked && (found.isFetching || settled !== query),
    failed: asked && found.isError,
  }
}

export function AddressHits({
  places,
  onPick,
}: {
  places: ReadonlyArray<Place>
  onPick: (place: Place) => void
}) {
  if (!places.length) return null
  return (
    <CommandGroup heading={m.search_places()}>
      {places.map((place) => (
        <Hit
          key={place.id}
          value={`place:${place.id}`}
          icon={IconMapPin}
          name={place.name}
          detail={place.detail}
          onSelect={() => onPick(place)}
        />
      ))}
    </CommandGroup>
  )
}

/** Addresses used before, each with a way to forget it. */
export function SavedHits({ onPick }: { onPick: (place: Place) => void }) {
  const saved = useSelector(placesStore, (s) => s.saved)
  if (!saved.length) return null
  return (
    <CommandGroup heading={m.search_saved()}>
      {saved.map((entry) => {
        const place = savedAsPlace(entry)
        return (
          <Hit
            key={place.id}
            value={place.id}
            icon={IconHistory}
            name={place.name}
            detail={place.detail}
            onSelect={() => onPick(place)}
            className="pr-1"
            aside={
              <Button
                variant="ghost"
                size="icon"
                className="text-muted-foreground"
                aria-label={m.saved_remove({ place: place.name })}
                onClick={(e) => {
                  // Forget it without also picking it.
                  e.stopPropagation()
                  forgetPlace(entry)
                }}
              >
                <IconX />
              </Button>
            }
          />
        )
      })}
    </CommandGroup>
  )
}
