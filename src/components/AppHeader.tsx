import { Logo } from '#/components/Logo'
import {
  IconChartLine,
  IconLayoutSidebar,
  IconList,
  IconMap,
  IconSteeringWheel,
  IconX,
} from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { useSelector } from '@tanstack/react-store'
import { cn } from '#/lib/utils'
import { AppMenu } from '#/components/AppMenu'
import { FuelToggle } from '#/components/FuelToggle'
import { MapSearch } from '#/components/MapSearch'
import { Button } from '#/components/ui/button'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useNow } from '#/hooks/use-now'
import type { City } from '#/lib/cities'
import { Skeleton } from '#/components/ui/skeleton'
import { formatRelative } from '#/lib/format'
import { fuelLabel } from '#/lib/i18n'
import { locationStore, stopDriving } from '#/stores/location'
import { mapStore, setPanelOpen } from '#/stores/map'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'

export function AppHeader({
  onPlanTrip,
  generatedAt,
  city: selectedCity,
}: {
  onPlanTrip: () => void
  generatedAt?: string
  city?: City | null
}) {
  const { view, fuel, city, to } = useAppSearch()
  const setSearch = useSetSearch()
  const now = useNow()
  const open = useSelector(mapStore, (s) => generatedAt == null || s.panelOpen)
  const driving = useSelector(locationStore, (s) => s.driving)
  const list = view === 'list'
  const compact = driving && !list
  return (
    <header
      inert={generatedAt == null}
      className="relative z-30 flex shrink-0 flex-wrap items-center gap-1.5 border-b bg-background px-3 pt-[max(env(safe-area-inset-top),0.5rem)] pb-2 lg:flex-nowrap lg:gap-4 lg:px-5 lg:py-3 mounted:flex-nowrap"
    >
      <div
        className={cn(
          'items-center gap-2.5 lg:flex lg:w-[calc(var(--panel)-2.25rem)] lg:pr-4',
          list ? 'flex flex-1 lg:flex-none' : 'hidden',
        )}
      >
        <Logo />
        <h1 className="text-xl font-semibold tracking-tight">{m.app_name()}</h1>
        <div
          className="hidden truncate text-xs text-muted-foreground lg:block"
          title={generatedAt}
        >
          {generatedAt ? (
            m.updated({
              time: formatRelative(new Date(generatedAt), getLocale(), now),
            })
          ) : (
            <Skeleton className="h-3 w-28" />
          )}
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto hidden size-9 lg:inline-flex"
          aria-label={open ? m.panel_hide() : m.panel_show()}
          aria-pressed={open}
          onClick={() => setPanelOpen(!open)}
        >
          <IconLayoutSidebar className="size-5" />
        </Button>
      </div>
      <MapSearch
        city={selectedCity}
        className={cn(
          'min-w-0 flex-1 lg:max-w-xl',
          (list || compact) && 'max-lg:hidden',
        )}
      />
      {compact && (
        <div className="flex flex-1 items-center gap-2 text-base font-semibold lg:hidden">
          <IconSteeringWheel aria-hidden className="size-6" /> {fuelLabel(fuel)}{' '}
          <Button
            variant="outline"
            aria-label={m.drive_exit()}
            onClick={stopDriving}
            className="ml-auto h-11 px-3 text-sm"
          >
            <IconX className="size-5" /> {m.drive_stop()}
          </Button>
        </div>
      )}
      <Button
        variant="ghost"
        size="icon"
        className={cn('size-12 lg:hidden', compact && 'hidden')}
        aria-label={list ? m.view_map() : m.view_list()}
        onClick={() => {
          if (!list) setPanelOpen(true)
          setSearch({ view: list ? 'map' : 'list' }, { push: true })
        }}
      >
        {list ? (
          <IconMap className="size-6" />
        ) : (
          <IconList className="size-6" />
        )}
      </Button>
      <FuelToggle
        className={cn(
          'order-last w-full lg:order-none lg:w-auto lg:shrink-0 mounted:order-none mounted:w-auto',
          compact && 'max-lg:hidden',
        )}
        itemClassName="h-12 text-sm lg:h-10 lg:min-w-20 mounted:h-10"
      />
      <Button
        variant="ghost"
        className={cn('ml-auto h-11 text-sm lg:h-10', !list && 'max-lg:hidden')}
        asChild
      >
        <Link to="/history" search={{ fuel, city: to ? undefined : city }}>
          <IconChartLine className="size-5" />
          <span className="max-sm:sr-only lg:max-xl:sr-only mounted:sr-only">
            {m.price_history()}
          </span>
        </Link>
      </Button>
      <AppMenu
        generatedAt={generatedAt}
        className="size-11 [&_svg]:size-6 lg:size-10 lg:[&_svg]:size-5"
        onPlanTrip={onPlanTrip}
      />
    </header>
  )
}
