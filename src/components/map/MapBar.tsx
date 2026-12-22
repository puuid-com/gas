import { lazy } from 'react'
import {
  IconRoute,
  IconSearch,
  IconSteeringWheel,
  IconX,
} from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useSelector } from '@tanstack/react-store'
import { FuelToggle } from '#/components/FuelToggle'
import { LazyDialog } from '#/components/LazyDialog'
import { SettingsButton } from '#/components/layout/SettingsButton'
import { routeSummary } from '#/components/trip/words'
import { Button } from '#/components/ui/button'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useMapPlace } from '#/hooks/use-stations'
import { useTripActions } from '#/hooks/use-trip'
import { cn } from '#/lib/utils'
import { stopDriving } from '#/stores/location'
import { BAR_ID, mapStore, setFound } from '#/stores/map'
import { m } from '#/paraglide/messages'
import type { Trip } from '#/hooks/use-trip'

const loadSearch = () => import('./MapSearch')
const MapSearch = lazy(loadSearch)

const BAR =
  'grid gap-2 px-3 pt-[max(env(safe-area-inset-top),0.75rem)] pb-2 lg:p-0'
/** Floats over the map on phones, sits on the page beside it on desktop. */
const PILL =
  'flex h-12 min-w-0 flex-1 items-center rounded-full bg-card shadow-float lg:shadow-card'

/** What the map is about: where, and which fuel. */
export function MapBar({ trip }: { trip: Trip }) {
  const { fuel } = useAppSearch()
  const setSearch = useSetSearch()
  return (
    <div id={BAR_ID} className={BAR}>
      <div className="flex items-center gap-2">
        {trip.active ? <TripPill trip={trip} /> : <SearchPill />}
        <SettingsButton className="size-12 bg-card shadow-float lg:hidden" />
      </div>
      <FuelToggle
        value={fuel}
        onChange={(next) => void setSearch({ fuel: next })}
        className="bg-card shadow-float [--segment:var(--secondary)] lg:shadow-card"
      />
      {!trip.active && <TripOffer />}
    </div>
  )
}

function SearchPill() {
  const place = useMapPlace()
  const found = useSelector(mapStore, (s) => s.place?.name ?? s.words)
  const setSearch = useSetSearch()
  const current = place?.name ?? found
  return (
    <div className={PILL}>
      <LazyDialog
        load={loadSearch}
        trigger={
          <button
            type="button"
            className="flex h-full min-w-0 flex-1 items-center gap-3 rounded-full pl-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <IconSearch aria-hidden className="size-5 shrink-0" />
            <span
              className={cn(
                'truncate pr-4',
                current ? 'font-semibold' : 'text-muted-foreground',
              )}
            >
              {current || m.search_map_placeholder()}
            </span>
          </button>
        }
      >
        {(dialog) => <MapSearch {...dialog} />}
      </LazyDialog>
      {current && (
        <Button
          variant="ghost"
          size="icon"
          className="mr-1"
          aria-label={m.search_clear()}
          onClick={() => {
            setFound({})
            void setSearch({ city: undefined, region: undefined })
          }}
        >
          <IconX />
        </Button>
      )}
    </div>
  )
}

/** Where the trip goes: tap to change it, or end it. */
function TripPill({ trip }: { trip: Trip }) {
  const { toName } = useAppSearch()
  const { clear } = useTripActions()
  const summary = routeSummary(trip)
  return (
    <div className={PILL}>
      <Link
        from="/map"
        to="/map"
        search={(prev) => ({ ...prev, view: 'list', tab: 'trip' })}
        className="flex h-full min-w-0 flex-1 items-center gap-3 rounded-full pl-4 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <IconRoute aria-hidden className="size-5 shrink-0" />
        <span className="min-w-0 leading-tight">
          <span className="block truncate font-semibold">
            {m.trip_short({ place: toName ?? m.trip_to() })}
          </span>
          {summary && (
            <span className="block truncate text-xs text-muted-foreground">
              {summary}
            </span>
          )}
        </span>
      </Link>
      <Button
        variant="ghost"
        size="icon"
        className="mr-1"
        aria-label={m.trip_clear()}
        onClick={clear}
      >
        <IconX />
      </Button>
    </div>
  )
}

/** An address on the map may well be where they're headed. */
function TripOffer() {
  const place = useSelector(mapStore, (s) => s.place)
  const { setDestination } = useTripActions()
  if (!place) return null
  return (
    <Button
      className="max-w-full justify-self-start shadow-float lg:shadow-none"
      onClick={() => {
        setFound({})
        setDestination(place)
      }}
    >
      <IconRoute data-icon="inline-start" />
      <span className="truncate">
        {m.search_trip_here({ place: place.name })}
      </span>
    </Button>
  )
}

/** Drive mode says it's on, and how to get out of it. */
export function DriveBar() {
  return (
    <div id={BAR_ID} className={BAR}>
      <div className="flex h-12 items-center gap-3 rounded-full bg-foreground pr-1.5 pl-4 text-background shadow-float">
        <IconSteeringWheel aria-hidden className="size-6" />
        <span className="flex-1 font-semibold">{m.drive_mode()}</span>
        <Button
          size="sm"
          className="bg-background/15 text-background hover:bg-background/25 dark:hover:bg-background/25"
          onClick={stopDriving}
        >
          {m.drive_stop()}
        </Button>
      </div>
    </div>
  )
}
