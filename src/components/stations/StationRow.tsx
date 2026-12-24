import { IconNavigation } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useSelector } from '@tanstack/react-store'
import { MedianGap, PumpPrice } from '#/components/PumpPrice'
import { StaleTag } from '#/components/StaleMark'
import { Button } from '#/components/ui/button'
import { useStaleDays } from '#/hooks/use-stale'
import { directionsUrl } from '#/lib/directions'
import { stationTitle, streetOf } from '#/lib/i18n'
import { cn } from '#/lib/utils'
import { prefsStore } from '#/stores/prefs'
import { m } from '#/paraglide/messages'
import type { LngLat } from '#/lib/geo'
import type { AppSearch } from '#/lib/map-search'
import type { Station } from '#/lib/stations'

/** A station, its price and the way there. The row opens it on the map. */
export function StationRow({
  station,
  price,
  median,
  town,
  away,
  detail = streetOf(station),
  note,
  best = false,
  then,
  search,
  replace,
}: {
  station: Station
  price: number
  /** What the price is compared with, when the row says how it does. */
  median?: number | null
  /** On a line of its own, when the next one is about the road there. */
  town?: string
  /** How far it is, or how far down the road. */
  away?: string | null
  detail?: string
  note?: string | null
  /** The one to go to. */
  best?: boolean
  /** Where a trip goes on to from there. */
  then?: LngLat
  search: Partial<AppSearch>
  replace?: boolean
}) {
  const app = useSelector(prefsStore, (s) => s.navApp)
  const staleDays = useStaleDays(station.id)
  const stale = staleDays != null
  const title = stationTitle(station)
  return (
    <div
      className={cn(
        'station-row transition-colors',
        best ? 'bg-primary/12 hover:bg-primary/20' : 'hover:bg-muted',
      )}
    >
      <div className="min-w-0">
        <Link
          to="/map"
          search={search}
          replace={replace}
          // The whole row opens the station; the button on it goes there.
          className="block truncate font-semibold outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-ring"
        >
          {title}
        </Link>
        {town && (
          <p className="truncate text-[13px] text-muted-foreground">{town}</p>
        )}
        <p className="line-clamp-2 text-[13px] leading-snug text-muted-foreground">
          {away && (
            <span className="font-medium text-foreground">{away} · </span>
          )}
          {detail}
        </p>
        {stale ? (
          <StaleTag days={staleDays} />
        ) : (
          note && (
            <p className="mt-1 text-[13px] leading-snug font-semibold text-pretty text-cheap">
              {note}
            </p>
          )
        )}
      </div>
      <div className="grid justify-items-end gap-1">
        <PumpPrice
          price={price}
          className={cn(
            'text-[1.75rem] min-[375px]:text-[1.875rem]',
            stale && 'text-muted-foreground',
          )}
        />
        {median != null && !stale && (
          <MedianGap price={price} median={median} />
        )}
      </div>
      <Button
        asChild
        variant={best ? 'default' : 'secondary'}
        size="icon-lg"
        className="relative size-11 min-[375px]:size-12"
      >
        <a
          href={directionsUrl(app, station, then)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={m.near_go_to({
            station: title,
            address: streetOf(station),
          })}
        >
          <IconNavigation aria-hidden className="size-6" />
        </a>
      </Button>
    </div>
  )
}
