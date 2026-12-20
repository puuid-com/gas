import { IconGasStation, IconRoute, IconMap } from '@tabler/icons-react'
import { RegionList } from '#/components/RegionList'
import { StationList } from '#/components/StationList'
import { TripPanel } from '#/components/TripPanel'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '#/components/ui/tabs'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useNow } from '#/hooks/use-now'
import type { City } from '#/lib/cities'
import type { StationsData } from '#/lib/stations'
import type { Trip } from '#/hooks/use-trip'
import { formatRelative } from '#/lib/format'
import { SOURCE_URL } from '#/lib/stations'
import { appVersion } from '#/lib/version'
import { Link } from '@tanstack/react-router'
import { getLocale } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'

/** Stations / Trip / Regions: a sidebar on desktop, a full screen on phones. */
export function Panel({
  feed,
  city,
  trip,
}: {
  feed?: StationsData
  city?: City | null
  trip?: Trip
}) {
  const { tab } = useAppSearch()
  const setSearch = useSetSearch()
  const generatedAt = feed?.generatedAt
  const now = useNow()

  return (
    <Tabs
      value={tab}
      onValueChange={(value) => setSearch({ tab: value as typeof tab })}
      className="min-h-0 flex-1 gap-0"
    >
      <TabsList
        variant="line"
        className="w-full shrink-0 border-b px-3 group-data-horizontal/tabs:h-13"
      >
        <TabsTrigger value="stations" className="px-0 text-sm">
          <IconGasStation className="size-4.5" aria-hidden />
          {m.tab_stations()}
        </TabsTrigger>
        <TabsTrigger value="trip" className="px-0 text-sm">
          <IconRoute className="size-4.5" aria-hidden />
          {m.tab_trip()}
        </TabsTrigger>
        <TabsTrigger value="regions" className="px-0 text-sm">
          <IconMap className="size-4.5" aria-hidden />
          {m.tab_regions()}
        </TabsTrigger>
      </TabsList>
      <TabsContent
        value="stations"
        className="flex min-h-0 flex-col data-[state=inactive]:hidden"
      >
        <StationList stations={feed?.stations} city={city} />
      </TabsContent>
      <TabsContent
        value="trip"
        className="flex min-h-0 flex-col data-[state=inactive]:hidden"
      >
        <TripPanel trip={trip} />
      </TabsContent>
      <TabsContent
        value="regions"
        className="flex min-h-0 flex-col data-[state=inactive]:hidden"
      >
        <RegionList pending={!feed} />
      </TabsContent>
      <footer className="flex flex-wrap gap-x-3 border-t mounted:hidden px-4 py-3 pb-[max(env(safe-area-inset-bottom),0.5rem)] text-[11px] text-muted-foreground lg:pb-2">
        <a
          href={new URL('/', SOURCE_URL).href}
          target="_blank"
          rel="noreferrer"
          className="hover:text-foreground"
        >
          {m.source_credit()}
        </a>
        <span className="ml-auto max-sm:hidden lg:hidden" title={generatedAt}>
          {generatedAt &&
            m.updated({
              time: formatRelative(new Date(generatedAt), getLocale(), now),
            })}
        </span>
        <Link
          to="/changelog"
          aria-label={m.app_version_label({ version: appVersion })}
          className="ml-auto font-mono tabular-nums hover:text-foreground"
        >
          {m.app_version({ version: appVersion })}
        </Link>
      </footer>
    </Tabs>
  )
}
