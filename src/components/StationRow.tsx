import { IconClockExclamation } from '@tabler/icons-react'
import { useStaleDays } from '#/components/StaleMark'
import { Button } from '#/components/ui/button'
import { RegionStar, TierBar } from '#/components/TierMark'
import { formatDistance } from '#/lib/geo'
import { MedianGap, PumpPrice } from '#/components/PumpPrice'
import { FUELS } from '#/lib/stations'
import type { Fuel, Station } from '#/lib/stations'
import { fuelLabel, stationTitle } from '#/lib/i18n'
import { cn } from '#/lib/utils'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { Tier } from '#/lib/pricing'

interface StationRowProps {
  station: Station
  price: number | null
  median?: number | null
  extent?: number
  /** Desktop station list compares every grade, highlighting this one. */
  compare?: Fuel
  tier: Tier | -1
  /** Cheapest of its group (region or route). */
  star?: boolean
  distanceKm?: number | null
  /** Replaces the town under the name. */
  subtitle?: React.ReactNode
  /** Replaces the distance under the price. */
  meta?: React.ReactNode
  onSelect: (id: string) => void
  className?: string
}

export function StationRow({
  station,
  compare,
  price,
  median,
  extent,
  tier,
  star,
  distanceKm,
  subtitle,
  meta,
  onSelect,
  className,
}: StationRowProps) {
  const locale = getLocale()
  // A price that hasn't moved in a week is probably wrong: don't sell it as cheap.
  const staleDays = useStaleDays(station.id)
  const stale = staleDays != null

  return (
    <Button
      variant="ghost"
      type="button"
      onClick={() => onSelect(station.id)}
      className={cn(
        'flex h-auto w-full items-center justify-start gap-2.5 border-0 px-4 py-3.5 lg:py-3 text-left whitespace-normal transition-colors outline-none hover:bg-muted/70 focus-visible:bg-muted',
        className,
      )}
    >
      <TierBar tier={tier} className="w-1" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-base font-semibold lg:text-sm">
          <span className="truncate">{stationTitle(station)}</span>
          {star && <RegionStar />}
          {stale && (
            <span
              className="flex shrink-0 items-center gap-0.5 text-xs font-medium text-warning tabular-nums"
              title={m.stale_title()}
            >
              <IconClockExclamation aria-hidden className="size-3.5" />
              {m.stale_days({ days: staleDays })}
              <span className="sr-only">{m.stale_title()}</span>
            </span>
          )}
        </div>
        <div className="mt-0.5 truncate text-sm font-normal text-muted-foreground lg:text-xs">
          {(meta != null || distanceKm != null) && (
            <span className="font-medium text-foreground lg:text-muted-foreground">
              {meta ?? formatDistance(distanceKm!, locale)} ·{' '}
            </span>
          )}
          {subtitle ?? (station.city || station.address)}
        </div>
      </div>
      {compare && (
        <FuelPrices
          station={station}
          compare={compare}
          stale={stale}
          tier={tier}
          median={median}
          extent={extent}
        />
      )}
      <StationPrice
        price={price}
        tier={tier}
        stale={stale}
        compare={compare}
        median={median}
      />
    </Button>
  )
}

function FuelPrices({
  station,
  compare,
  stale,
  tier,
  median,
  extent,
}: Pick<StationRowProps, 'station' | 'tier' | 'median' | 'extent'> & {
  compare: Fuel
  stale: boolean
}) {
  const price = station.prices[compare]
  return (
    <div className="hidden shrink-0 grid-cols-(--prices) items-center text-center lg:grid">
      {FUELS.map((f) => {
        const amount = station.prices[f]
        return (
          <span
            key={f}
            className={cn(
              'flex items-center justify-center py-1 text-lg text-muted-foreground',
              f === compare && 'text-2xl text-foreground',
              f === compare &&
                !stale &&
                tier === 0 &&
                amount != null &&
                'bg-foreground text-background',
              stale && 'text-muted-foreground',
            )}
          >
            <span className="sr-only">{fuelLabel(f)} </span>
            {amount == null ? '—' : <PumpPrice price={amount} />}
          </span>
        )
      })}
      {price != null && median != null && !stale && (
        <MedianGap
          price={price}
          median={median}
          extent={extent}
          className="ml-2"
        />
      )}
    </div>
  )
}

function StationPrice({
  price,
  tier,
  stale,
  compare,
  median,
}: Pick<StationRowProps, 'price' | 'tier' | 'compare' | 'median'> & {
  stale: boolean
}) {
  return (
    <div
      className={cn(
        'flex shrink-0 flex-col items-end gap-1',
        compare && 'lg:hidden',
      )}
    >
      {price == null ? (
        <span className="text-sm font-normal text-muted-foreground">
          {m.unavailable()}
        </span>
      ) : (
        <>
          <PumpPrice
            price={price}
            className={cn(
              'text-3xl lg:text-2xl',
              !stale &&
                tier === 0 &&
                'bg-foreground px-1.5 py-1 text-background',
              stale && 'text-muted-foreground',
            )}
          />
          {median != null && !stale && (
            <MedianGap price={price} median={median} />
          )}
        </>
      )}
    </div>
  )
}
