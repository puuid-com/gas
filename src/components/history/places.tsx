import { useState } from 'react'
import { IconMapPin } from '@tabler/icons-react'
import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { SpreadChart } from '#/components/history/lazy-charts'
import { ChartSlot, Delta, Key, Section } from '#/components/history/parts'
import { StaleNotice, StaleTag } from '#/components/StaleMark'
import { Button } from '#/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '#/components/ui/collapsible'
import { Skeleton } from '#/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '#/components/ui/table'
import { usePickPlace } from '#/hooks/use-history-search'
import { useNow } from '#/hooks/use-now'
import { groupCities } from '#/lib/cities'
import { formatRelative } from '#/lib/format'
import { QUEBEC, STALE_DAYS, isStale, unchangedDays } from '#/lib/history'
import {
  staleListQueryOptions,
  staleStationsQueryOptions,
} from '#/lib/history.query'
import {
  formatCount,
  stationTitle,
  stationsCount,
  cents,
  price,
  tankDollars,
} from '#/lib/i18n'
import { priceSpread } from '#/lib/price-patterns'
import { medianGap } from '#/lib/pricing'
import { stationsQueryOptions } from '#/lib/stations.query'
import { cn } from '#/lib/utils'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type {
  RegionSummary,
  StationRecord,
  StationSummary,
} from '#/lib/history'
import type { Fuel, Station } from '#/lib/stations'

/** A station's address, how fresh its prices are, and the way to the map. */
export function StationDetails({
  station,
  first,
  last,
  fuel,
}: StationSummary & { fuel: Fuel }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="flex min-w-0 flex-col gap-1 text-sm text-muted-foreground">
        <p>{station.address}</p>
        <StationUpdated station={station} first={first} last={last} />
      </div>
      <Button variant="outline" size="sm" asChild>
        <Link to="/map" search={{ station: station.id, fuel }}>
          <IconMapPin data-icon="inline-start" />
          {m.history_open_station()}
        </Link>
      </Button>
    </div>
  )
}

function StationUpdated({ station, first, last }: StationSummary) {
  const now = useNow()
  if (station.seenAt < last) return <p>{m.history_station_gone()}</p>
  if (isStale(station.changedAt, station.seenAt))
    return (
      <StaleNotice
        changedAt={station.changedAt}
        seenAt={station.seenAt}
        trackedSince={first}
      />
    )
  const time = formatRelative(
    new Date(station.changedAt * 1000),
    getLocale(),
    now,
  )
  return (
    <p>
      {station.changedAt <= first
        ? m.prices_unchanged_since_start({ time })
        : m.prices_changed({ time })}
    </p>
  )
}

/** Too few stations for a shape: the list says it all. */
const SPREAD_STATIONS = 12
const CHEAPEST_SHOWN = 6
const SPREAD_GRID =
  'grid gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]'
const SPREAD_TITLE = 'border-b pb-2 text-sm font-medium'
// The price summary and chart key each wrap to two lines on phones.
const SPREAD_CAPTION = 'block min-h-10 sm:min-h-5'
const SPREAD_KEY = 'min-h-9 sm:min-h-4'

/** What each station charges now, from the live feed, and the cheapest. */
export function SpreadSection({
  fuel,
  region,
  city,
  station,
}: {
  fuel: Fuel
  region?: string
  city?: string
  /** The station being shown, marked among its region's. */
  station?: StationRecord
}) {
  // A station's page is about the station, but this is about its region.
  const title =
    station && region ? `${m.history_spread()} · ${region}` : m.history_spread()
  const { data, isPending } = useQuery(stationsQueryOptions)
  const { data: stale } = useQuery(staleStationsQueryOptions)
  if (isPending)
    return (
      <Section
        title={title}
        caption={<span className={SPREAD_CAPTION}>{m.loading_prices()}</span>}
      >
        <div className={SPREAD_GRID} aria-busy="true">
          <div className="flex min-w-0 flex-col gap-3">
            <h3 className={SPREAD_TITLE}>{m.history_spread_chart()}</h3>
            <ChartSlot size="spread" />
            <div className={SPREAD_KEY}>
              <Skeleton className="h-4 w-2/3" />
            </div>
          </div>
          <div>
            <h3 className={SPREAD_TITLE}>{m.history_cheapest()}</h3>
            <div className="divide-y">
              {Array.from({ length: CHEAPEST_SHOWN }, (_, i) => (
                <div
                  key={i}
                  className="flex h-13.25 items-center gap-3 last:h-13"
                >
                  <div className="grid flex-1 gap-2">
                    <Skeleton className="h-3.5 w-2/5" />
                    <Skeleton className="h-3 w-4/5" />
                  </div>
                  <Skeleton className="h-4 w-12" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </Section>
    )
  const stations = (
    (city
      ? groupCities(data?.stations ?? []).get(city)?.stations
      : data?.stations.filter((s) => !region || s.region === region)) ?? []
  ).filter((s) => s.prices[fuel] != null)
  if (!stations.length)
    return <Section title={title} caption={m.error_loading()} />

  return (
    <Spread
      title={title}
      stations={stations}
      fuel={fuel}
      station={station}
      // A low price nobody updated isn't a deal.
      current={stations.filter((s) => !stale || !(s.id in stale.changedAt))}
    />
  )
}

function Spread({
  title,
  stations,
  current,
  fuel,
  station,
}: {
  title: string
  /** Every one sells the fuel. */
  stations: ReadonlyArray<Station>
  /** The ones whose price was updated lately. */
  current: ReadonlyArray<Station>
  fuel: Fuel
  station?: StationRecord
}) {
  const spread = priceSpread(stations.map((s) => s.prices[fuel]!))
  const few = stations.length < SPREAD_STATIONS
  const saving = medianGap(spread.median, spread.cheap)
  const counts = {
    count: formatCount(spread.cheapCount),
    total: formatCount(spread.total),
    price: price(spread.cheap),
  }
  const caption = few
    ? m.history_spread_few({
        low: price(spread.min),
        high: price(spread.max),
        count: stationsCount(spread.total),
      })
    : saving > 0
      ? `${m.history_spread_cheap({ ...counts, amount: cents(saving) })} ${tankDollars(saving)}.`
      : m.history_spread_same(counts)
  const cheapest = [...current]
    .sort((a, b) => a.prices[fuel]! - b.prices[fuel]!)
    .slice(0, few ? SPREAD_STATIONS : CHEAPEST_SHOWN)
  return (
    <Section
      title={title}
      caption={<span className={SPREAD_CAPTION}>{caption}</span>}
    >
      <div className={few ? 'grid' : SPREAD_GRID}>
        {!few && (
          <SpreadFigure
            spread={spread}
            own={station?.prices[fuel] ?? undefined}
            label={title}
          />
        )}
        <CheapestList stations={cheapest} fuel={fuel} median={spread.median} />
      </div>
    </Section>
  )
}

function SpreadFigure({
  spread,
  own,
  label,
}: {
  spread: ReturnType<typeof priceSpread>
  /** The price of the station being shown. */
  own?: number
  label: string
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h3 className={SPREAD_TITLE}>{m.history_spread_chart()}</h3>
      <ChartSlot size="spread">
        <SpreadChart spread={spread} price={own} label={label} />
      </ChartSlot>
      <p
        className={cn(
          SPREAD_KEY,
          'flex flex-wrap content-start gap-x-5 gap-y-1 text-xs text-muted-foreground',
        )}
      >
        <Key mark="bg-tier-0">
          {m.history_spread_key({ price: price(spread.cheap) })}
        </Key>
        {own != null && (
          <Key mark="bg-foreground">{m.history_this_station()}</Key>
        )}
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="h-3 border-l-[1.5px] border-dashed border-muted-foreground"
          />
          {m.history_spread_median({ price: price(spread.median) })}
        </span>
        {spread.outside > 0 && (
          <span>
            {m.history_spread_outside({
              count: stationsCount(spread.outside),
            })}
          </span>
        )}
      </p>
    </div>
  )
}

function CheapestList({
  stations,
  fuel,
  median,
}: {
  stations: ReadonlyArray<Station>
  fuel: Fuel
  median: number
}) {
  const pickPlace = usePickPlace()
  return (
    <div className="min-w-0">
      <h3 className={SPREAD_TITLE}>{m.history_cheapest()}</h3>
      <ol className="divide-y">
        {stations.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => void pickPlace({ station: s.id })}
              className="flex w-full items-center gap-3 py-2 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">
                  {stationTitle(s)}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {s.address}
                </span>
              </span>
              <span className="text-xs">
                <Delta cents={medianGap(s.prices[fuel]!, median)} />
              </span>
              <strong className="w-12 text-right font-semibold tabular-nums">
                {price(s.prices[fuel])}
              </strong>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}

const TREND = { width: 120, height: 28 }

/** A region's month in a line, on its own scale. */
function Trend({ values }: { values: ReadonlyArray<number> }) {
  const low = Math.min(...values)
  const span = Math.max(...values) - low || 1
  const points = values.map((v, i) => [
    4 + (i / Math.max(1, values.length - 1)) * (TREND.width - 8),
    4 + (1 - (v - low) / span) * (TREND.height - 8),
  ])
  const [x, y] = points[points.length - 1]
  return (
    <svg
      aria-hidden
      width={TREND.width}
      height={TREND.height}
      className="block"
    >
      <polyline
        points={points.map((p) => p.join()).join(' ')}
        fill="none"
        strokeWidth={1.5}
        strokeLinejoin="round"
        className="stroke-muted-foreground"
      />
      <circle cx={x} cy={y} r={3} className="fill-foreground" />
    </svg>
  )
}

/** Every region's price now and how it got there, like a market board. */
export function RegionSection({
  regions,
  selected,
}: {
  regions: ReadonlyArray<RegionSummary>
  selected?: string
}) {
  const pickPlace = usePickPlace()
  const pick = (region: string) =>
    pickPlace({ region: region === QUEBEC ? undefined : region })
  const change = (move: number | null) =>
    move == null ? '—' : <Delta cents={move} />

  return (
    <Section title={m.history_regions()} caption={m.history_regions_caption()}>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{m.history_region()}</TableHead>
            <TableHead className="hidden md:table-cell">
              {m.range_1m()}
            </TableHead>
            <TableHead className="text-right">{m.history_col_now()}</TableHead>
            <TableHead className="text-right">
              {m.history_change_day()}
            </TableHead>
            <TableHead className="text-right">
              {m.history_change_week()}
            </TableHead>
            <TableHead className="hidden text-right md:table-cell">
              {m.history_change_month()}
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {regions.map((r) => (
            <TableRow
              key={r.region}
              data-state={r.region === selected ? 'selected' : undefined}
              className="cursor-pointer"
              onClick={() => void pick(r.region)}
            >
              <TableCell className="max-w-28 sm:max-w-60">
                <button
                  type="button"
                  aria-pressed={r.region === selected}
                  className={cn(
                    'block w-full truncate text-left outline-none focus-visible:underline',
                    r.region === QUEBEC ? 'font-semibold' : 'font-medium',
                  )}
                  onClick={(e) => {
                    e.stopPropagation()
                    void pick(r.region)
                  }}
                >
                  {r.region || m.whole_province()}
                </button>
              </TableCell>
              <TableCell className="hidden py-1 md:table-cell">
                <Trend values={r.trend} />
              </TableCell>
              <TableCell className="text-right font-semibold tabular-nums">
                {price(r.median)}
              </TableCell>
              <TableCell className="text-right">{change(r.day)}</TableCell>
              <TableCell className="text-right">{change(r.week)}</TableCell>
              <TableCell className="hidden text-right md:table-cell">
                {change(r.month)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Section>
  )
}

/** Stations whose prices sat unchanged for STALE_DAYS or more. */
export function StaleList({ fuel, region }: { fuel: Fuel; region?: string }) {
  const { data } = useSuspenseQuery(staleListQueryOptions(region))
  const [open, setOpen] = useState(false)
  if (data.total === 0) return null

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-t pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          <strong className="font-semibold">
            {m.history_stale_count({ count: stationsCount(data.total) })}
          </strong>
          <span className="block text-muted-foreground">
            {m.stale_list_caption({ days: STALE_DAYS })}
          </span>
        </p>
        <CollapsibleTrigger asChild>
          <Button variant="outline" size="sm">
            {open ? m.history_stale_hide() : m.history_stale_show()}
          </Button>
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent className="mt-4">
        <ul className="flex flex-col divide-y border-y">
          {data.stations.map((s) => (
            <StaleRow key={s.id} station={s} fuel={fuel} showRegion={!region} />
          ))}
        </ul>
        {data.total > data.stations.length && (
          <p className="mt-3 text-xs text-muted-foreground">
            {m.stale_more({ count: data.total - data.stations.length })}
          </p>
        )}
      </CollapsibleContent>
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
        className="flex w-full items-center gap-3 py-2.5 text-left transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">
            {station.brand ?? station.name}
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            {station.city || station.address}
            {showRegion && ` · ${station.region}`}
          </span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-0.5">
          <span className="text-base font-semibold text-muted-foreground tabular-nums">
            {price(station.prices[fuel])}
          </span>
          <StaleTag days={unchangedDays(station.changedAt, station.seenAt)} />
        </span>
      </button>
    </li>
  )
}
