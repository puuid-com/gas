import { useState } from 'react'
import { IconHistory } from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { FuelToggle } from '#/components/FuelToggle'
import { Highway } from '#/components/home/Scenery'
import { SettingsButton } from '#/components/layout/SettingsButton'
import { RowList } from '#/components/stations/RowList'
import { RowSkeletons } from '#/components/stations/RowSkeletons'
import { RoadStrip } from '#/components/trip/RoadStrip'
import { StopRow } from '#/components/trip/StopRow'
import { routeSummary } from '#/components/trip/words'
import { TripFields } from '#/components/trip/TripFields'
import { TripStatus } from '#/components/trip/TripStatus'
import { Button } from '#/components/ui/button'
import { NativeSelect, NativeSelectOption } from '#/components/ui/native-select'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useTripActions } from '#/hooks/use-trip'
import { distanceKm } from '#/lib/geo'
import { BIG_TOWNS } from '#/lib/places'
import { locationStore } from '#/stores/location'
import { placesStore, savedAsPlace } from '#/stores/places'
import { CORRIDORS_KM, setCorridor } from '#/stores/trip'
import { m } from '#/paraglide/messages'
import type { Trip } from '#/hooks/use-trip'
import type { CorridorKm } from '#/stores/trip'

type Sort = 'price' | 'along'

/** Say where you're going, then see every station on the way. */
export function TripPanel({ trip }: { trip: Trip }) {
  const { to } = useAppSearch()
  const [sort, setSort] = useState<Sort>('price')
  const candidates = trip.along?.candidates ?? []
  const stops =
    sort === 'price'
      ? candidates
      : [...candidates].sort((a, b) => a.alongKm - b.alongKm)
  const cheapest = candidates.at(0)
  const header = (
    <div className="grid shrink-0 gap-4 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-4 lg:px-5 lg:pt-5">
      <div className="flex min-h-12 items-center justify-between gap-3 lg:min-h-0">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight">
          {to ? (routeSummary(trip) ?? m.tab_trip()) : m.trip_to_placeholder()}
        </h1>
        <SettingsButton className="size-11 bg-foreground/5 lg:hidden" />
      </div>
      <TripFields />
      {to ? (
        <OnTheWay trip={trip} sort={sort} onSort={setSort} />
      ) : (
        <Planning />
      )}
    </div>
  )
  if (!to) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">
        {header}
        <div className="pointer-events-none relative mt-auto max-h-40 flex-1 overflow-hidden">
          <Highway mood="usual" />
        </div>
      </div>
    )
  }
  return (
    <RowList
      rows={stops}
      keyOf={(stop) => stop.station.id}
      about={to}
      header={header}
    >
      {(stop) => <StopRow stop={stop} trip={trip} best={stop === cheapest} />}
    </RowList>
  )
}

/** Nobody plans a trip to where they already are. */
const AWAY_KM = 30

/** Before there is a destination: what this is for, and where they may go. */
function Planning() {
  const saved = useSelector(placesStore, (s) => s.saved)
  const fix = useSelector(locationStore, (s) => s.fix)
  const { setDestination } = useTripActions()
  return (
    <>
      <p className="text-pretty text-muted-foreground">{m.trip_intro()}</p>
      {saved.length === 0 ? (
        <ul aria-label={m.trip_ideas()} className="flex flex-wrap gap-2">
          {BIG_TOWNS.filter(
            (town) => !fix || distanceKm(fix, town) > AWAY_KM,
          ).map((town) => (
            <li key={town.id}>
              <Button
                variant="outline"
                className="h-11"
                onClick={() => setDestination(town)}
              >
                {town.name}
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <section>
          <h2 className="px-1 pb-1 font-semibold lg:px-0">
            {m.search_saved()}
          </h2>
          <ul className="-mx-2 grid">
            {saved.map((entry) => {
              const place = savedAsPlace(entry)
              return (
                <li key={place.id}>
                  <button
                    type="button"
                    onClick={() => setDestination(place)}
                    className="flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 text-left outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <IconHistory
                      aria-hidden
                      className="size-5 shrink-0 text-muted-foreground"
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {place.name}
                      </span>
                      {place.detail && (
                        <span className="block truncate text-[13px] text-muted-foreground">
                          {place.detail}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </>
  )
}

function OnTheWay({
  trip,
  sort,
  onSort,
}: {
  trip: Trip
  sort: Sort
  onSort: (sort: Sort) => void
}) {
  const { fuel } = useAppSearch()
  const setSearch = useSetSearch()
  const { along, route, corridorKm } = trip
  const line = route.data?.line
  const found = along != null && along.candidates.length > 0
  return (
    <>
      <FuelToggle
        value={fuel}
        onChange={(next) => void setSearch({ fuel: next })}
      />
      {trip.pending && (
        <div className="-mx-3">
          <RowSkeletons count={6} />
        </div>
      )}
      {found && line && (
        <RoadStrip
          stops={along.candidates.map((c) => ({
            distanceKm: c.alongKm,
            tier: along.tiers.get(c.station.id) ?? -1,
          }))}
          rangeKm={Math.max(1, line.lengthKm)}
          markKm={along.candidates[0].alongKm}
          startLabel={m.strip_start()}
          toDestination
        />
      )}
      {along && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <ToggleGroup
            type="single"
            value={sort}
            onValueChange={(next) => next && onSort(next as Sort)}
            aria-label={m.sort_label()}
          >
            <ToggleGroupItem value="price">{m.sort_price()}</ToggleGroupItem>
            <ToggleGroupItem value="along">{m.sort_distance()}</ToggleGroupItem>
          </ToggleGroup>
          <NativeSelect
            aria-label={m.corridor_label()}
            value={corridorKm}
            onChange={(e) => setCorridor(Number(e.target.value) as CorridorKm)}
          >
            {CORRIDORS_KM.map((km) => (
              <NativeSelectOption key={km} value={km}>
                {m.off_route({ distance: `${km} km` })}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      )}
      {!trip.pending && !found && <TripStatus trip={trip} />}
    </>
  )
}
