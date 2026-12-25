import { useSelector } from '@tanstack/react-store'
import { useAppSearch } from '#/hooks/use-app-search'
import { TIERS } from '#/lib/pricing'
import { locationStore } from '#/stores/location'
import { m } from '#/paraglide/messages'
import { MapCredits } from './MapCredits'

/** What the colours mean, and where the map comes from. */
export function MapKey() {
  const { to } = useAppSearch()
  const driving = useSelector(locationStore, (s) => s.driving)
  return (
    <div className="grid min-w-0 justify-items-start gap-1.5">
      {!driving && (
        <p
          title={to ? m.legend_title_route() : m.legend_title()}
          className="flex h-7 items-center gap-1.5 rounded-full bg-card px-2.5 text-xs font-medium whitespace-nowrap shadow-card max-[21rem]:hidden"
        >
          {m.legend_cheaper()}
          <span aria-hidden className="flex gap-0.5">
            {TIERS.map((tier) => (
              <span
                key={tier}
                className="size-2.5 rounded-full"
                style={{ background: `var(--tier-${tier})` }}
              />
            ))}
          </span>
          {m.legend_pricier()}
        </p>
      )}
      <MapCredits />
    </div>
  )
}
