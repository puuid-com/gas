import { IconNavigation } from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { Button } from '#/components/ui/button'
import { directionsUrl, navAppLabel, supportsStops } from '#/lib/directions'
import { cn } from '#/lib/utils'
import { prefsStore } from '#/stores/prefs'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'
import type { LngLat } from '#/lib/geo'

/** One tap hands the station over to the app that gives directions. */
export function GoButton({
  to,
  then,
  className,
}: {
  to: LngLat
  /** On a trip: stop at `to` on the way here, where the app allows it. */
  then?: LngLat
  className?: string
}) {
  const app = useSelector(prefsStore, (s) => s.navApp)
  const asStop = then != null && supportsStops(app)
  return (
    <Button
      asChild
      size="lg"
      className={cn('h-14 min-w-0 px-5 text-lg', className)}
    >
      <a
        href={directionsUrl(app, to, then)}
        target="_blank"
        rel="noopener noreferrer"
      >
        <IconNavigation data-icon="inline-start" className="size-6" />
        {asStop ? m.directions_stop() : m.near_go()}
        <span className="truncate font-normal">
          · {navAppLabel(app, getLocale())}
        </span>
      </a>
    </Button>
  )
}
