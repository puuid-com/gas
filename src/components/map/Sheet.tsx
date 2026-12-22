import { useRef, useState } from 'react'
import { IconChevronUp } from '@tabler/icons-react'
import { Handle, Heading, SheetFrame, TopRows } from './SheetFrame'
import { DriveCard } from '#/components/drive/DriveCard'
import { StationDetail } from '#/components/stations/StationDetail'
import {
  CandidateRow,
  Nothing,
  useListTitle,
} from '#/components/stations/StationList'
import { StopRow } from '#/components/trip/StopRow'
import { TripStatus } from '#/components/trip/TripStatus'
import { Button } from '#/components/ui/button'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useStations } from '#/hooks/use-stations'
import { listSummary } from '#/lib/i18n'
import { cn } from '#/lib/utils'
import { SHEET_ROWS } from '#/stores/map'
import { m } from '#/paraglide/messages'
import type { MapPrices } from '#/hooks/use-map-prices'

/**
 * What phones show at the foot of the map: the station that was tapped, the
 * road ahead, or the cheapest stations around, which open into the full list.
 */
export function Sheet({ prices }: { prices: MapPrices }) {
  const { station: id } = useAppSearch()
  const setSearch = useSetSearch()
  const { byId } = useStations()
  const [open, setOpen] = useState(false)
  const station = id ? byId.get(id) : undefined
  const { trip, drive, driving } = prices

  const seeList = () =>
    void setSearch(
      { view: 'list', tab: trip.active ? 'trip' : 'stations' },
      { push: true },
    )
  const swipe = useSwipe((up) => {
    if (station) {
      if (!up) void setSearch({ station: undefined })
    } else if (driving) setOpen(up)
    else if (up) seeList()
  })

  if (station)
    return (
      <SheetFrame>
        <Handle {...swipe} />
        <StationDetail station={station} trip={trip} />
      </SheetFrame>
    )
  if (driving)
    return (
      <SheetFrame>
        <Button
          variant="ghost"
          aria-expanded={open}
          aria-label={open ? m.sheet_collapse() : m.sheet_expand()}
          className="sticky top-0 z-10 flex h-9 w-full touch-none rounded-none bg-card mounted:hidden"
          onClick={() => setOpen(!open)}
          {...swipe}
        >
          <IconChevronUp
            className={cn(
              'size-6 text-muted-foreground transition-transform',
              open && 'rotate-180',
            )}
          />
        </Button>
        <DriveCard view={drive} trip={trip} open={open} />
      </SheetFrame>
    )
  return (
    // Nothing here scrolls, so the whole sheet can be pulled up.
    <SheetFrame>
      <div className="touch-none mounted:touch-auto" {...swipe}>
        <Handle />
        {trip.active ? (
          <TripTop prices={prices} onOpen={seeList} />
        ) : (
          <NearbyTop prices={prices} onOpen={seeList} />
        )}
      </div>
    </SheetFrame>
  )
}

function NearbyTop({
  prices: { nearby },
  onOpen,
}: {
  prices: MapPrices
  onOpen: () => void
}) {
  const title = useListTitle()
  const top = nearby?.candidates.slice(0, SHEET_ROWS)
  return (
    <>
      <Heading
        title={title}
        detail={nearby && listSummary(nearby)}
        onOpen={onOpen}
      />
      <TopRows
        rows={
          top?.length === 0
            ? [
                <div key="none" className="px-3">
                  <Nothing />
                </div>,
              ]
            : top?.map((candidate, i) => (
                <CandidateRow
                  key={candidate.station.id}
                  candidate={candidate}
                  median={nearby?.range?.median}
                  best={i === 0}
                />
              ))
        }
      />
    </>
  )
}

function TripTop({
  prices: { trip },
  onOpen,
}: {
  prices: MapPrices
  onOpen: () => void
}) {
  const top = trip.along?.candidates.slice(0, SHEET_ROWS)
  return (
    <>
      <Heading
        title={m.trip_best()}
        detail={
          trip.along ? listSummary(trip.along) : trip.pending ? undefined : null
        }
        onOpen={onOpen}
      />
      <TopRows
        rows={
          trip.pending
            ? undefined
            : top?.length
              ? top.map((stop, i) => (
                  <StopRow
                    key={stop.station.id}
                    stop={stop}
                    trip={trip}
                    best={i === 0}
                  />
                ))
              : [
                  <div key="none" className="px-3">
                    <TripStatus trip={trip} />
                  </div>,
                ]
        }
      />
    </>
  )
}

/** How far a finger goes before it's a swipe rather than a tap. */
const SWIPE_PX = 24

/** Pulling the sheet up or down. A swipe that ends on a row doesn't open it. */
function useSwipe(onSwipe: (up: boolean) => void) {
  const from = useRef<number | null>(null)
  const swiped = useRef(false)
  return {
    onPointerDown: (e: React.PointerEvent) => {
      from.current = e.clientY
      swiped.current = false
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (from.current == null) return
      const down = e.clientY - from.current
      from.current = null
      swiped.current = Math.abs(down) > SWIPE_PX
      if (swiped.current) onSwipe(down < 0)
    },
    onPointerCancel: () => {
      from.current = null
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (!swiped.current) return
      e.preventDefault()
      e.stopPropagation()
      swiped.current = false
    },
  }
}
