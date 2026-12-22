import { useState } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { Card } from '#/components/Card'
import { StaleTag } from '#/components/StaleMark'
import { Button } from '#/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '#/components/ui/collapsible'
import { usePickPlace } from '#/hooks/use-history-search'
import { STALE_DAYS, unchangedDays } from '#/lib/history'
import { staleListQueryOptions } from '#/lib/history.query'
import { price, stationsCount } from '#/lib/i18n'
import { m } from '#/paraglide/messages'
import type { StationRecord } from '#/lib/history'
import type { Fuel } from '#/lib/stations'

/** Stations whose prices sat unchanged for STALE_DAYS or more. */
export function StaleList({ fuel, region }: { fuel: Fuel; region?: string }) {
  const { data } = useSuspenseQuery(staleListQueryOptions(region))
  const [open, setOpen] = useState(false)
  if (data.total === 0) return null

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <Card
        heading="h3"
        title={m.history_stale_count({ count: stationsCount(data.total) })}
        answer={m.stale_list_caption({ days: STALE_DAYS })}
        aside={
          <CollapsibleTrigger asChild>
            <Button variant="secondary">
              {open ? m.history_stale_hide() : m.history_stale_show()}
            </Button>
          </CollapsibleTrigger>
        }
      >
        <CollapsibleContent>
          <ul className="-mx-3 grid">
            {data.stations.map((s) => (
              <StaleRow
                key={s.id}
                station={s}
                fuel={fuel}
                showRegion={!region}
              />
            ))}
          </ul>
          {data.total > data.stations.length && (
            <p className="mt-3 text-[13px] text-muted-foreground">
              {m.stale_more({ count: data.total - data.stations.length })}
            </p>
          )}
        </CollapsibleContent>
      </Card>
    </Collapsible>
  )
}

function StaleRow({
  station,
  fuel,
  showRegion,
}: {
  station: StationRecord
  fuel: Fuel
  showRegion: boolean
}) {
  const pickPlace = usePickPlace()
  return (
    <li>
      <button
        type="button"
        onClick={() => void pickPlace({ station: station.id })}
        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">
            {station.brand ?? station.name}
          </span>
          <span className="block truncate text-[13px] text-muted-foreground">
            {station.city || station.address}
            {showRegion && ` · ${station.region}`}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="figures font-bold text-muted-foreground">
            {price(station.prices[fuel])}
          </span>
          <StaleTag days={unchangedDays(station.changedAt, station.seenAt)} />
        </span>
      </button>
    </li>
  )
}
