import { useState } from 'react'
import { IconCircleDot, IconMapPinFilled, IconX } from '@tabler/icons-react'
import { PlaceField } from '#/components/PlaceField'
import {
  CorridorToggle,
  TripStatus,
  TripStopRow,
  corridorSummary,
  routeSummary,
} from '#/components/TripParts'
import { Button } from '#/components/ui/button'
import { StationRowSkeleton } from '#/components/StationRow'
import { Skeleton } from '#/components/ui/skeleton'
import { useSelector } from '@tanstack/react-store'
import { tripStore } from '#/stores/trip'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useTripActions } from '#/hooks/use-trip'
import type { Trip } from '#/hooks/use-trip'
import { m } from '#/paraglide/messages'

type SortKey = 'price' | 'along'

/** Trip tab: pick where you're going, then every station along the way. */
export function TripPanel({ trip }: { trip?: Trip }) {
  const { station: selected, to } = useAppSearch()
  const pending = !trip || trip.pending
  const setSearch = useSetSearch()
  const [sort, setSort] = useState<SortKey>('price')
  const [focusFrom, setFocusFrom] = useState(false)
  const along = trip?.along

  const stops = along
    ? sort === 'price'
      ? along.candidates
      : [...along.candidates].sort((a, b) => a.alongKm - b.alongKm)
    : []

  return (
    <div className="flex min-h-0 flex-1 flex-col mounted:overflow-y-auto">
      <div className="flex shrink-0 flex-col gap-3 border-b p-4">
        <TripFields
          trip={trip}
          focusFrom={focusFrom}
          onOriginSelect={() => setFocusFrom(false)}
        />
        {to ? (
          <TripFilters trip={trip} sort={sort} setSort={setSort} />
        ) : (
          <p className="text-sm text-muted-foreground">{m.trip_intro()}</p>
        )}
      </div>

      {to &&
        (pending ? (
          <div
            aria-busy="true"
            aria-label={m.trip_loading()}
            className="min-h-0 flex-1 divide-y overflow-hidden"
          >
            {Array.from({ length: 8 }, (_, i) => (
              <StationRowSkeleton key={i} />
            ))}
          </div>
        ) : (
          <TripStatus
            trip={trip}
            onChooseStart={() => setFocusFrom(true)}
            className="px-4"
          />
        ))}

      {along && (
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain mounted:flex-none mounted:overflow-visible">
          {stops.map((stop) => (
            <TripStopRow
              key={stop.station.id}
              stop={stop}
              along={along}
              detours={trip.detours}
              onSelect={(id) => setSearch({ station: id, view: 'map' })}
              className={
                stop.station.id === selected ? 'border-b bg-muted' : 'border-b'
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}

function TripFilters({
  trip,
  sort,
  setSort,
}: {
  trip?: Trip
  sort: SortKey
  setSort: (sort: SortKey) => void
}) {
  const corridorKm = useSelector(tripStore, (s) => s.corridorKm)
  const pending = !trip || trip.pending
  const summary = trip && routeSummary(trip)
  const along = trip?.along
  return (
    <>
      <div className="flex items-center gap-2">
        <CorridorToggle value={corridorKm} />
        {pending ? (
          <Skeleton className="ml-auto h-3 w-24" />
        ) : (
          summary && (
            <p className="ml-auto truncate text-xs text-muted-foreground tabular-nums">
              {summary}
            </p>
          )
        )}
      </div>
      {(pending || (along && along.candidates.length > 0)) && (
        <div className="flex items-center gap-2">
          <ToggleGroup
            type="single"
            variant="outline"
            size="sm"
            spacing={0}
            value={sort}
            aria-label={m.sort_label()}
            onValueChange={(value) => value && setSort(value as SortKey)}
          >
            <ToggleGroupItem value="price" className="h-11 px-3 lg:h-9">
              {m.sort_price()}
            </ToggleGroupItem>
            <ToggleGroupItem value="along" className="h-11 px-3 lg:h-9">
              {m.sort_along()}
            </ToggleGroupItem>
          </ToggleGroup>
          {along ? (
            <p className="ml-auto truncate text-xs text-muted-foreground tabular-nums">
              {corridorSummary(along)}
            </p>
          ) : (
            <Skeleton className="ml-auto h-3 w-32" />
          )}
        </div>
      )}
    </>
  )
}

function TripFields({
  trip,
  focusFrom,
  onOriginSelect,
}: {
  trip?: Trip
  focusFrom: boolean
  onOriginSelect: () => void
}) {
  const actions = useTripActions()
  const { view, from, fromName, to, toName } = useAppSearch()
  return (
    <div className="flex items-stretch border bg-background">
      <div className="flex min-w-0 flex-1 flex-col divide-y">
        <PlaceField
          label={m.trip_from()}
          icon={<IconCircleDot className="text-user" />}
          value={from ? fromName : m.my_location()}
          editValue={from ? fromName : undefined}
          placeholder={m.trip_from_placeholder()}
          allowMyLocation
          // Also when the map's card sends us here for a missing start.
          autoFocus={
            focusFrom || (trip?.active && !trip.origin && view === 'list')
          }
          onSelect={(place) => {
            onOriginSelect()
            actions.setOrigin(place)
          }}
        />
        <PlaceField
          label={m.trip_to()}
          icon={<IconMapPinFilled />}
          value={toName}
          editValue={toName}
          placeholder={m.trip_to_placeholder()}
          // Phones arrive here from the map's trip button: type right away.
          autoFocus={!!trip && !to && view === 'list'}
          onSelect={(place) => place && actions.setDestination(place)}
        />
      </div>
      {to && (
        <Button
          variant="ghost"
          size="icon"
          className="h-auto w-12 shrink-0 rounded-none border-l"
          aria-label={m.trip_clear()}
          onClick={actions.clear}
        >
          <IconX />
        </Button>
      )}
    </div>
  )
}
