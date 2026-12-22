import { IconFlagFilled } from '@tabler/icons-react'
import { formatDistance } from '#/lib/geo'
import { roadBlockCount, roadBlocks } from '#/lib/pricing'
import { cn } from '#/lib/utils'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { Tier } from '#/lib/pricing'

const TIER_BG: Record<Tier | -1, string> = {
  [-1]: 'bg-foreground/8',
  0: 'bg-tier-0',
  1: 'bg-tier-1',
  2: 'bg-tier-2',
  3: 'bg-tier-3',
  4: 'bg-tier-4',
}

/**
 * A stretch of road as a row of blocks, each in the colour of the best price
 * on it, with a post where the station to stop at is. The road is either the
 * next few kilometres or, on a trip, the whole drive to the destination.
 */
export function RoadStrip({
  stops,
  rangeKm,
  markKm,
  startLabel,
  toDestination = false,
}: {
  /** Stations by distance from the start of the strip. */
  stops: ReadonlyArray<{ distanceKm: number; tier: Tier | -1 }>
  rangeKm: number
  /** Where the recommended station is, when there is one. */
  markKm?: number | null
  startLabel: string
  /** The strip ends at the trip's destination. */
  toDestination?: boolean
}) {
  const locale = getLocale()
  const blocks = roadBlocks(stops, rangeKm, roadBlockCount(rangeKm))
  const markAt = markKm == null ? null : Math.min(100, (markKm / rangeKm) * 100)
  const end = formatDistance(rangeKm, locale)
  return (
    <div
      role="img"
      aria-label={
        toDestination
          ? m.strip_trip({ distance: end })
          : m.ahead_strip({ distance: end })
      }
      className="grid gap-1.5"
    >
      <div className="relative flex gap-0.5">
        {blocks.map((block) => (
          <span
            key={block.fromKm}
            className={cn(
              'h-3 flex-1 first:rounded-l-full last:rounded-r-full',
              TIER_BG[block.tier],
            )}
          />
        ))}
        {markAt != null && (
          <span
            className="absolute -inset-y-1.5 w-1.5 -translate-x-1/2 rounded-full bg-foreground ring-2 ring-card"
            style={{ left: `clamp(3px, ${markAt}%, calc(100% - 3px))` }}
          />
        )}
      </div>
      <div className="figures flex justify-between text-[13px] text-muted-foreground">
        <span>{startLabel}</span>
        <span>{formatDistance(rangeKm / 2, locale)}</span>
        <span className="flex items-center gap-1">
          {toDestination && <IconFlagFilled className="size-3.5" />}
          {end}
        </span>
      </div>
    </div>
  )
}
