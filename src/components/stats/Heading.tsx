import { IconChevronDown, IconMapPin } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { FuelToggle } from '#/components/FuelToggle'
import { PlacePicker } from '#/components/PlacePicker'
import { StaleNotice } from '#/components/StaleMark'
import { Button } from '#/components/ui/button'
import {
  useHistorySearch,
  usePickPlace,
  useSetHistorySearch,
} from '#/hooks/use-history-search'
import { useNow } from '#/hooks/use-now'
import { formatRelative } from '#/lib/format'
import { isStale } from '#/lib/history'
import { addressOf } from '#/lib/i18n'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { StationSummary } from '#/lib/history'
import type { Fuel } from '#/lib/stations'

/** Where and which fuel: everything under it is about these two. */
export function Heading({
  name,
  children,
}: {
  name: string
  children?: React.ReactNode
}) {
  const { fuel } = useHistorySearch()
  const setSearch = useSetHistorySearch()
  const pickPlace = usePickPlace()
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-4 px-1 pb-2">
      <div className="min-w-0">
        <h1>
          <PlacePicker
            stations
            onPick={(place) => {
              if (place)
                void pickPlace({
                  ...place,
                  ...('region' in place && {
                    region: place.region || undefined,
                  }),
                })
            }}
            trigger={
              <button
                type="button"
                aria-label={m.place_change({ place: name })}
                className="group -ml-1 flex items-center gap-2.5 rounded-xl px-1 text-left text-4xl leading-[1.1] font-bold tracking-[-0.03em] text-balance outline-none focus-visible:ring-2 focus-visible:ring-ring lg:text-5xl"
              >
                {name}
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <IconChevronDown
                    aria-hidden
                    className="size-5 stroke-[2.5]"
                  />
                </span>
              </button>
            }
          />
        </h1>
        {children}
      </div>
      <FuelToggle
        value={fuel}
        onChange={(next) => void setSearch({ fuel: next })}
        className="sm:w-auto"
      />
    </div>
  )
}

/** A station's address, how fresh its prices are, and the way to the map. */
export function StationLine({
  station,
  first,
  last,
  fuel,
}: StationSummary & { fuel: Fuel }) {
  const now = useNow()
  const stale = isStale(station.changedAt, station.seenAt)
  const time = formatRelative(
    new Date(station.changedAt * 1000),
    getLocale(),
    now,
  )
  return (
    <div className="mt-2 grid justify-items-start gap-3">
      <p>
        {addressOf(station)}
        {!stale && (
          <span className="block text-[13px] text-muted-foreground">
            {station.seenAt < last
              ? m.history_station_gone()
              : station.changedAt <= first
                ? m.prices_unchanged_since_start({ time })
                : m.prices_changed({ time })}
          </span>
        )}
      </p>
      {stale && (
        <StaleNotice
          changedAt={station.changedAt}
          seenAt={station.seenAt}
          trackedSince={first}
        />
      )}
      <Button variant="secondary" asChild>
        <Link to="/map" search={{ station: station.id, fuel }}>
          <IconMapPin data-icon="inline-start" />
          {m.history_open_station()}
        </Link>
      </Button>
    </div>
  )
}
