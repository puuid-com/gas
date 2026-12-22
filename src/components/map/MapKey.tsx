import { useSelector } from '@tanstack/react-store'
import { useAppSearch } from '#/hooks/use-app-search'
import { TIERS } from '#/lib/pricing'
import { locationStore } from '#/stores/location'
import { m } from '#/paraglide/messages'

/** Who made the map under the prices; its licence asks to say so. */
const CREDITS = [
  { name: 'OpenFreeMap', href: 'https://openfreemap.org' },
  { name: '© OpenMapTiles', href: 'https://www.openmaptiles.org/' },
  {
    name: '© OpenStreetMap',
    href: 'https://www.openstreetmap.org/copyright',
  },
]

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
      <p className="flex flex-wrap gap-x-1.5 rounded-lg bg-card/75 px-2 py-0.5 text-[10px] leading-snug text-(--map-label)">
        {CREDITS.map(({ name, href }) => (
          <a
            key={name}
            href={href}
            target="_blank"
            rel="noreferrer"
            className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
          >
            {name}
          </a>
        ))}
      </p>
    </div>
  )
}
