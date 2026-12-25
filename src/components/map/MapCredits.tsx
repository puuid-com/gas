import { cn } from '#/lib/utils'

/** Who made the map under the prices; its licence asks to say so. */
const CREDITS = [
  { name: 'OpenFreeMap', href: 'https://openfreemap.org' },
  { name: '© OpenMapTiles', href: 'https://www.openmaptiles.org/' },
  {
    name: '© OpenStreetMap',
    href: 'https://www.openstreetmap.org/copyright',
  },
]

export function MapCredits({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        'flex flex-wrap gap-x-1.5 rounded-lg bg-card/75 px-2 py-0.5 text-[10px] leading-snug text-(--map-label)',
        className,
      )}
    >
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
  )
}
