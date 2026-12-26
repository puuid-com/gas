import { useQuery } from '@tanstack/react-query'
import { Card } from '#/components/Card'
import { Columns } from '#/components/charts/Columns'
import { Key, Legend } from '#/components/charts/Plot'
import { countScale } from '#/components/charts/scale'
import { middleOf } from '#/components/charts/days'
import { MedianGap } from '#/components/PumpPrice'
import { Skeleton } from '#/components/ui/skeleton'
import { usePickPlace } from '#/hooks/use-history-search'
import { getCities, useStationFeed } from '#/hooks/use-stations'
import { formatCents, formatPrice } from '#/lib/format'
import { staleStationsQueryOptions } from '#/lib/history.query'
import {
  addressOf,
  cents,
  price,
  stationsCount,
  stationTitle,
  tankSaving,
} from '#/lib/i18n'
import { priceSpread } from '#/lib/price-patterns'
import { medianGap } from '#/lib/pricing'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { Spread } from '#/lib/price-patterns'
import type { Fuel, Station } from '#/lib/stations'

/** With fewer stations than this there's no shape: the list says it all. */
const CHART_STATIONS = 12
const SHOWN = 6
const SIDE_BY_SIDE = 'grid grid-cols-1 gap-x-12 gap-y-8 lg:grid-cols-2'

/** What each station charges right now, and the ones to go to. */
export function WhereCard({
  fuel,
  region,
  city,
  station,
}: {
  fuel: Fuel
  region?: string
  city?: string
  /** The station the page is about, marked among its region's. */
  station?: string
}) {
  const feed = useStationFeed()
  const stale = useQuery(staleStationsQueryOptions)
  const title =
    station && region ? `${m.where_title()} · ${region}` : m.where_title()
  if (feed.isPending || stale.isPending)
    return (
      <Card title={title} answer={m.loading_prices()}>
        <div className={SIDE_BY_SIDE} aria-busy="true">
          <Skeleton className="h-72 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      </Card>
    )
  const all = feed.data?.stations ?? []
  const sellers = (
    (city
      ? getCities(all).get(city)?.stations
      : all.filter((s) => !region || s.region === region)) ?? []
  ).filter((s) => s.prices[fuel] != null)
  if (!sellers.length) return <Card title={title} answer={m.error_loading()} />
  // A price nobody updated in a week says nothing about prices now.
  const stations = sellers.filter(
    (s) => !(s.id in (stale.data?.changedAt ?? {})),
  )
  if (!stations.length) return <Card title={title} answer={m.strips_stale()} />

  const spread = priceSpread(stations.map((s) => s.prices[fuel]!))
  const few = stations.length < CHART_STATIONS
  const cheapest = [...stations]
    .sort((a, b) => a.prices[fuel]! - b.prices[fuel]!)
    .slice(0, few ? CHART_STATIONS : SHOWN)
  return (
    <Card title={title} answer={whereText(spread, few)}>
      <div className={few ? undefined : SIDE_BY_SIDE}>
        {!few && (
          <SpreadChart
            spread={spread}
            own={stations.find((s) => s.id === station)?.prices[fuel]}
          />
        )}
        <CheapestList stations={cheapest} fuel={fuel} median={spread.median} />
      </div>
    </Card>
  )
}

function whereText(spread: Spread, few: boolean) {
  if (few)
    return m.where_few({
      low: price(spread.min),
      high: price(spread.max),
      count: stationsCount(spread.total),
    })
  const saving = medianGap(spread.median, spread.cheap)
  const counts = {
    count: stationsCount(spread.cheapCount),
    total: spread.total,
    price: price(spread.cheap),
  }
  return saving > 0
    ? m.where_cheap({
        ...counts,
        amount: cents(saving),
        tank: tankSaving(saving),
      })
    : m.where_same(counts)
}

/** Stations at each price now: the cheap ones, and where the middle is. */
function SpreadChart({
  spread: { bins, step, cheap, median, outside },
  own,
}: {
  spread: Spread
  /** The price of the station the page is about. */
  own?: number | null
}) {
  const locale = getLocale()
  const binOf = (value: number) => Math.floor(value / step) * step
  const every = Math.max(1, Math.ceil((bins.length - 1) / 4))
  const middle = bins.findIndex((bin) => bin.price === binOf(median))
  return (
    <div className="grid content-start gap-3">
      <h3 className="font-semibold">{m.where_chart()}</h3>
      <Columns
        label={m.where_chart()}
        scale={countScale(bins.map((bin) => bin.count))}
        rest={Math.max(0, middle)}
        className="h-52"
        columns={bins.map((bin) => ({
          id: bin.price,
          bars: [
            {
              value: bin.count,
              className:
                own != null && bin.price === binOf(own)
                  ? 'bg-foreground'
                  : bin.price <= cheap
                    ? 'bg-tier-0'
                    : 'bg-tier-2',
            },
          ],
        }))}
        marks={bins.flatMap((bin, i) =>
          i % every === 0
            ? [
                {
                  x: middleOf(i, bins.length),
                  label: formatCents(bin.price, locale),
                },
              ]
            : [],
        )}
        readout={(i) => ({
          title: `${formatPrice(bins[i].price, locale)} – ${formatCents(bins[i].price + step - 0.1, locale)}`,
          rows: [{ value: stationsCount(bins[i].count) }],
        })}
      >
        {middle >= 0 && (
          <span
            aria-hidden
            className="absolute inset-y-0 border-l-2 border-dotted border-foreground"
            style={{ left: `${middleOf(middle, bins.length)}%` }}
          />
        )}
      </Columns>
      <Legend unit={m.where_unit()}>
        <Key mark="square" className="bg-tier-0">
          {m.where_key_cheap({ price: price(cheap) })}
        </Key>
        <Key mark="tick">{m.where_key_middle({ price: price(median) })}</Key>
        {own != null && <Key mark="square">{m.history_this_station()}</Key>}
        {outside > 0 && (
          <span>{m.where_outside({ count: stationsCount(outside) })}</span>
        )}
      </Legend>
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
      <h3 className="font-semibold">{m.where_list()}</h3>
      <ol className="-mx-3 mt-1">
        {stations.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => void pickPlace({ station: s.id })}
              className="flex w-full items-center gap-3 rounded-2xl px-3 py-2 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">
                  {stationTitle(s)}
                </span>
                <span className="block truncate text-[13px] text-muted-foreground">
                  {addressOf(s)}
                </span>
              </span>
              <span className="text-right">
                <span className="figures block font-bold">
                  {price(s.prices[fuel])}
                </span>
                <MedianGap price={s.prices[fuel]!} median={median} />
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  )
}
