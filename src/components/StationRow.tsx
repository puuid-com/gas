import { IconClockExclamation } from '@tabler/icons-react'
import { useStaleDays } from '#/components/StaleMark'
import { Button } from '#/components/ui/button'
import { RegionStar, TierBar } from '#/components/TierMark'
import { formatDistance } from '#/lib/geo'
import { formatPrice } from '#/lib/format'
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
          {compare && distanceKm != null && (
            <span className="hidden lg:inline">
              {formatDistance(distanceKm, locale)} ·{' '}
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
        />
      )}
      <StationPrice
        price={price}
        tier={tier}
        stale={stale}
        compare={compare}
        meta={meta}
        distanceKm={distanceKm}
      />
    </Button>
  )
}

function FuelPrices({
  station,
  compare,
  stale,
  tier,
}: Pick<StationRowProps, 'station' | 'tier'> & {
  compare: Fuel
  stale: boolean
}) {
  const locale = getLocale()
  return (
    <div className="hidden grid-cols-3 items-center text-center text-sm font-normal text-muted-foreground tabular-nums lg:grid">
      {FUELS.map((f) => {
        const amount = station.prices[f]
        return (
          <span
            key={f}
            className={cn(
              'w-16 py-1.5',
              f === compare && 'bg-muted font-semibold text-foreground',
              f === compare &&
                !stale &&
                tier === 0 &&
                'bg-tier-0/10 text-tier-0',
              stale && 'text-muted-foreground',
            )}
          >
            <span className="sr-only">{fuelLabel(f)} </span>
            {amount == null ? '—' : formatPrice(amount, locale)}
          </span>
        )
      })}
    </div>
  )
}

function StationPrice({
  price,
  tier,
  stale,
  compare,
  meta,
  distanceKm,
}: Pick<
  StationRowProps,
  'price' | 'tier' | 'compare' | 'distanceKm' | 'meta'
> & { stale: boolean }) {
  const locale = getLocale()
  return (
    <div
      className={cn('flex shrink-0 flex-col items-end', compare && 'lg:hidden')}
    >
      <div
        className={cn(
          'text-3xl leading-none lg:text-2xl font-semibold tracking-tight tabular-nums',
          // The low prices are the ones worth finding: fill them in.
          !stale && tier === 0 && 'bg-tier-0 px-1.5 py-1 text-tier-0-fg',
          !stale && tier === 1 && 'bg-tier-1 px-1.5 py-1 text-tier-1-fg',
          stale && 'text-muted-foreground',
          price == null && 'text-sm font-normal text-muted-foreground',
        )}
      >
        {price == null ? m.unavailable() : formatPrice(price, locale)}
      </div>
      {(meta != null || distanceKm != null) && (
        <div className="mt-1 text-sm text-muted-foreground tabular-nums">
          {meta ?? formatDistance(distanceKm!, locale)}
        </div>
      )}
    </div>
  )
}
