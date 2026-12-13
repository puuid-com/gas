import { useRef, useState } from 'react'
import { useSelector } from '@tanstack/react-store'
import { IconChevronUp, IconRoute, IconX } from '@tabler/icons-react'
import { AppHeader } from '#/components/AppHeader'
import { DriveCard } from '#/components/DriveCard'
import { MapControls } from '#/components/MapControls'
import { StationMap } from '#/components/map/StationMap'
import { NearbyCard } from '#/components/NearbyCard'
import { Panel } from '#/components/Panel'
import { StationDetail } from '#/components/StationDetail'
import { TripCard } from '#/components/TripCard'
import { Button } from '#/components/ui/button'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useGeoErrorToasts } from '#/hooks/use-geo-error-toasts'
import { useMapPrices } from '#/hooks/use-map-prices'
import type { MapPrices } from '#/hooks/use-map-prices'
import { useCity, useStations } from '#/hooks/use-stations'
import { useTripActions } from '#/hooks/use-trip'
import { cn } from '#/lib/utils'
import { locationStore } from '#/stores/location'
import { mapStore, setPanelOpen, setPlace } from '#/stores/map'
import { m } from '#/paraglide/messages'

const CHIP =
  'h-11 min-w-0 bg-background px-3 text-sm shadow-md shadow-black/10 lg:h-9 dark:bg-background'

export function MapChrome() {
  const { station: selected, view, to } = useAppSearch()
  const { byId } = useStations()
  const station = selected && byId.has(selected) ? selected : undefined
  const setSearch = useSetSearch()
  const driving = useSelector(locationStore, (s) => s.driving)
  const panelOpen = useSelector(mapStore, (s) => s.panelOpen)
  const nearby = !station && !driving && !to
  const prices = useMapPrices()
  useGeoErrorToasts()

  const openTrip = () => {
    setPanelOpen(true)
    setSearch({ view: 'list', tab: 'trip' }, { push: true })
  }

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-background pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] [--panel:clamp(24rem,32vw,32rem)]">
      <AppHeader onPlanTrip={openTrip} />
      <div className="relative flex min-h-0 flex-1">
        <aside
          className={cn(
            'flex-col border-r bg-background max-lg:absolute max-lg:inset-0 max-lg:z-20 lg:w-(--panel) lg:shrink-0',
            view === 'list' ? 'max-lg:flex' : 'max-lg:hidden',
            panelOpen ? 'lg:flex' : 'lg:hidden',
          )}
        >
          <Panel />
        </aside>
        <div
          className={cn(
            'flex min-w-0 flex-1 flex-col mounted:flex-row',
            !nearby && 'lg:flex-row',
            view === 'list' && 'max-lg:invisible',
          )}
        >
          <div className="relative min-h-0 min-w-0 flex-1 overflow-hidden bg-muted">
            <StationMap prices={prices} />
            <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap gap-2 *:pointer-events-auto lg:inset-x-5 lg:top-5">
              <ActiveChips />
            </div>
            <div className="absolute right-3 bottom-3 z-10 lg:right-5 lg:bottom-5">
              <MapControls />
            </div>
          </div>
          {station ? (
            <div className={SIDE}>
              <StationDetail id={station} median={prices.median} />
            </div>
          ) : (
            <Sheet
              key={driving ? 'drive' : to ? 'trip' : 'nearby'}
              prices={prices}
              driving={driving}
              trip={!!to}
              onSeeList={openTrip}
            />
          )}
        </div>
      </div>
    </main>
  )
}

const SHEET =
  'shrink-0 overflow-y-auto overscroll-contain border-t bg-background pb-[env(safe-area-inset-bottom)] max-lg:max-h-[65%] mounted:w-[min(50vw,24rem)] mounted:max-h-full mounted:border-t-0 mounted:border-l'
const SIDE = cn(
  SHEET,
  'lg:w-[clamp(21rem,27vw,26rem)] lg:border-t-0 lg:border-l',
)

function Sheet({
  prices,
  driving,
  trip,
  onSeeList,
}: {
  prices: MapPrices
  driving: boolean
  trip: boolean
  onSeeList: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const swipe = useSheetSwipe(setExpanded)
  return (
    <div
      className={cn(
        driving || trip ? SIDE : SHEET,
        !expanded && 'max-lg:[touch-action:pan-down] mounted:touch-pan-y',
      )}
      {...(!expanded && swipe)}
    >
      <Button
        variant="ghost"
        type="button"
        aria-expanded={expanded}
        aria-label={expanded ? m.sheet_collapse() : m.sheet_expand()}
        className="sticky top-0 z-10 flex h-11 mounted:h-9 w-full touch-none rounded-none bg-background lg:hidden"
        onClick={() => setExpanded(!expanded)}
        {...(expanded && swipe)}
      >
        <IconChevronUp
          className={cn(
            'size-6 text-muted-foreground',
            expanded && 'rotate-180',
          )}
        />
      </Button>
      {driving ? (
        <DriveCard
          view={prices.drive}
          trip={prices.trip}
          collapsed={!expanded}
        />
      ) : trip ? (
        <TripCard collapsed={!expanded} onSeeList={onSeeList} />
      ) : (
        <NearbyCard result={prices.nearby} collapsed={!expanded} />
      )}
    </div>
  )
}

/** What the map is narrowed to, each with its way out, and the trip on offer. */
function ActiveChips() {
  const { region, to, toName } = useAppSearch()
  const city = useCity()
  const setSearch = useSetSearch()
  const { clear: clearTrip, setDestination } = useTripActions()
  const driving = useSelector(locationStore, (s) => s.driving)
  const place = useSelector(mapStore, (s) => s.place)
  return (
    <>
      {/* The search bar names the city, but phones hide it while driving. */}
      {city && driving && (
        <Button
          variant="outline"
          className={cn(CHIP, 'lg:hidden')}
          onClick={() => setSearch({ city: undefined })}
        >
          <span className="truncate">{city.name}</span>
          <IconX data-icon="inline-end" />
          <span className="sr-only">{m.city_clear()}</span>
        </Button>
      )}
      {region && !city && (
        <Button
          variant="outline"
          className={CHIP}
          onClick={() => setSearch({ region: undefined })}
        >
          <span className="truncate">{region}</span>
          <IconX data-icon="inline-end" />
          <span className="sr-only">{m.whole_province()}</span>
        </Button>
      )}
      {to && (
        <Button variant="outline" className={CHIP} onClick={clearTrip}>
          <IconRoute data-icon="inline-start" />
          <span className="truncate">{toName ?? m.trip_to()}</span>
          <IconX data-icon="inline-end" />
          <span className="sr-only">{m.trip_clear()}</span>
        </Button>
      )}
      {place && !to && (
        <Button
          className={cn(CHIP, 'bg-primary dark:bg-primary')}
          onClick={() => {
            setDestination({ ...place, id: place.name })
            setPlace(null)
          }}
        >
          <IconRoute data-icon="inline-start" />
          <span className="truncate">
            {m.search_trip_here({ place: place.name })}
          </span>
        </Button>
      )}
    </>
  )
}

/** Swipe up on the collapsed sheet. Keep the expanded list scrollable. */
function useSheetSwipe(onChange: (expanded: boolean) => void) {
  const startY = useRef<number | null>(null)
  const swiped = useRef(false)
  return {
    onPointerDown: (e: React.PointerEvent) => {
      startY.current = e.clientY
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (startY.current == null) return
      const dy = e.clientY - startY.current
      startY.current = null
      swiped.current = Math.abs(dy) > 24
      if (swiped.current) onChange(dy < 0)
    },
    // A swipe that ends on a station row must not also select it.
    onClickCapture: (e: React.MouseEvent) => {
      if (swiped.current) {
        e.preventDefault()
        e.stopPropagation()
      }
      swiped.current = false
    },
    onPointerCancel: () => {
      startY.current = null
    },
  }
}
