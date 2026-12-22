import { useState } from 'react'
import { IconArrowLeft, IconMap2 } from '@tabler/icons-react'
import { DriveCard } from '#/components/drive/DriveCard'
import { RegionList } from '#/components/stations/RegionList'
import { StationDetail } from '#/components/stations/StationDetail'
import { StationList } from '#/components/stations/StationList'
import { TripPanel } from '#/components/trip/TripPanel'
import { Button } from '#/components/ui/button'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useStations } from '#/hooks/use-stations'
import { isTrip } from '#/lib/map-search'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { MapPrices } from '#/hooks/use-map-prices'

/** The list: beside the map on desktop, a page of its own on phones. */
export function Panel({ prices, wide }: { prices: MapPrices; wide: boolean }) {
  const { view } = useAppSearch()
  // Phones only need the list once someone asks for it, then it stays.
  const open = wide || view === 'list'
  const [opened, setOpened] = useState(open)
  if (open && !opened) setOpened(true)
  if (!opened) return null
  return wide ? <Beside prices={prices} /> : <List prices={prices} phone />
}

function List({
  prices: { trip, nearby },
  phone = false,
  className,
}: {
  prices: MapPrices
  phone?: boolean
  className?: string
}) {
  const search = useAppSearch()
  const planning = isTrip(search)
  return (
    <>
      <div className={cn('flex min-h-0 flex-1 flex-col', className)}>
        {planning ? (
          <TripPanel trip={trip} />
        ) : search.tab === 'regions' ? (
          <RegionList />
        ) : (
          <StationList nearby={nearby} />
        )}
      </div>
      {phone && (!planning || trip.active) && <ShowMap />}
    </>
  )
}

const OVER = 'absolute inset-0 overflow-y-auto overscroll-contain bg-card'

/** The station picked, or the road ahead, over the list it goes back to. */
function Beside({ prices }: { prices: MapPrices }) {
  const { station: id } = useAppSearch()
  const { byId } = useStations()
  const { trip, drive, driving } = prices
  const station = id ? byId.get(id) : undefined
  return (
    <>
      <List
        prices={prices}
        className={cn((station || driving) && 'invisible')}
      />
      {station ? (
        <div className={OVER}>
          <BackToList />
          <StationDetail station={station} trip={trip} />
        </div>
      ) : (
        driving && (
          <div className={OVER}>
            <DriveCard view={drive} trip={trip} open />
          </div>
        )
      )}
    </>
  )
}

function BackToList() {
  const setSearch = useSetSearch()
  return (
    <Button
      variant="ghost"
      className="mt-2 ml-2"
      onClick={() => void setSearch({ station: undefined })}
    >
      <IconArrowLeft data-icon="inline-start" />
      {m.back_to_list()}
    </Button>
  )
}

function ShowMap() {
  const setSearch = useSetSearch()
  return (
    <Button
      size="lg"
      className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-foreground text-background shadow-float hover:bg-foreground dark:hover:bg-foreground"
      onClick={() => void setSearch({ view: 'map' })}
    >
      <IconMap2 data-icon="inline-start" />
      {m.view_map()}
    </Button>
  )
}
