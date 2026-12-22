import { useState } from 'react'
import { IconCurrentLocation } from '@tabler/icons-react'
import { AddressHits, SavedHits, useAddresses } from '#/components/AddressHits'
import { Hit, SearchDialog } from '#/components/SearchDialog'
import { CommandGroup } from '#/components/ui/command'
import { m } from '#/paraglide/messages'
import type { DialogState } from '#/components/LazyDialog'
import type { Place } from '#/lib/places'

/** Where a trip starts, or where it goes. */
export default function AddressSearch({
  end,
  onPick,
  ...dialog
}: DialogState & {
  end: 'from' | 'to'
  /** Null is wherever they are. */
  onPick: (place: Place | null) => void
}) {
  const [query, setQuery] = useState('')
  const { hits, searching, failed } = useAddresses(query)
  const pick = (place: Place | null) => {
    dialog.onOpenChange(false)
    onPick(place)
  }
  return (
    <SearchDialog
      {...dialog}
      title={end === 'from' ? m.trip_from() : m.trip_to()}
      placeholder={
        end === 'from' ? m.trip_from_placeholder() : m.trip_to_placeholder()
      }
      query={query}
      onQuery={setQuery}
      searching={searching}
      empty={
        failed
          ? m.places_failed()
          : query.trim()
            ? m.places_none()
            : m.trip_type_address()
      }
    >
      {!query.trim() && (
        <>
          {end === 'from' && (
            <CommandGroup>
              <Hit
                value="here"
                icon={IconCurrentLocation}
                iconClassName="text-user"
                name={m.my_location()}
                onSelect={() => pick(null)}
              />
            </CommandGroup>
          )}
          <SavedHits onPick={pick} />
        </>
      )}
      <AddressHits places={hits} onPick={pick} />
    </SearchDialog>
  )
}
