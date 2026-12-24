import { IconArrowRight } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { Button } from '#/components/ui/button'
import { placeSearch } from '#/lib/map-search'
import { m } from '#/paraglide/messages'
import type { Place } from '#/lib/map-search'
import type { Fuel } from '#/lib/stations'

/** On to everything we know about this place's prices. */
export function StatsLink({ fuel, place }: { fuel: Fuel; place: Place }) {
  return (
    <Button
      asChild
      variant="ghost"
      className="-mx-3 -mb-3 h-12 justify-between rounded-lg border-0 px-3"
    >
      <Link to="/history" search={{ ...placeSearch(place), fuel }}>
        {m.stats_all()}
        <IconArrowRight data-icon="inline-end" />
      </Link>
    </Button>
  )
}
