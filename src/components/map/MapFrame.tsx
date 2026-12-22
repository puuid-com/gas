import { SiteHeader } from '#/components/layout/SiteHeader'
import { TabBar } from '#/components/layout/TabBar'
import { useAppSearch } from '#/hooks/use-app-search'
import { cn } from '#/lib/utils'
import { FRAME_ID } from '#/stores/map'
import { m } from '#/paraglide/messages'

/**
 * The map fills the screen. Phones get the search over it, a sheet at its foot
 * and the list as a page of its own; desktops get the list beside it. The
 * server draws the same frame while the prices are on their way.
 */
export function MapFrame({
  bar,
  panel,
  sheet,
  corners,
  children,
  driving = false,
  busy = false,
}: {
  bar: React.ReactNode
  panel: React.ReactNode
  sheet: React.ReactNode
  /** Over the map's bottom corners: its key, then its buttons. */
  corners?: React.ReactNode
  children?: React.ReactNode
  driving?: boolean
  busy?: boolean
}) {
  const { view } = useAppSearch()
  const list = view === 'list' && !driving
  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background pr-[env(safe-area-inset-right)] pl-[env(safe-area-inset-left)] [--panel:clamp(24rem,30vw,28rem)] [--side:min(50vw,24rem)]">
      <SiteHeader wide className="max-lg:hidden" />
      <main
        aria-busy={busy}
        aria-label={busy ? m.loading_prices() : m.view_map()}
        inert={busy}
        className="relative min-h-0 flex-1 lg:grid lg:grid-cols-[var(--panel)_minmax(0,1fr)] lg:gap-4 lg:px-4 lg:pb-4"
      >
        <div
          className={cn(
            'pointer-events-none absolute inset-0 z-20 flex min-h-0 flex-col *:pointer-events-auto lg:pointer-events-auto lg:static lg:gap-3',
            list ? 'max-lg:bg-card' : 'mounted:right-(--side)',
          )}
        >
          {bar}
          <div
            className={cn(
              'relative flex min-h-0 flex-1 flex-col overflow-hidden bg-card lg:rounded-3xl lg:shadow-card',
              // Hidden, it still remembers how far down it was.
              !list && 'max-lg:invisible',
            )}
          >
            {panel}
          </div>
        </div>
        <div
          className={cn(
            'absolute inset-0 overflow-hidden lg:relative lg:rounded-3xl lg:shadow-card',
            // Keeps its size and its place under the list.
            list && 'max-lg:invisible',
          )}
        >
          <div
            id={FRAME_ID}
            className="absolute inset-0 isolate bg-(--map-land) mounted:right-(--side)"
          >
            {children}
          </div>
          <div className="pointer-events-none absolute inset-0 flex flex-col justify-end mounted:flex-row">
            <div className="flex items-end justify-between gap-2 p-3 *:pointer-events-auto mounted:min-w-0 mounted:flex-1 lg:p-4">
              {corners}
            </div>
            {sheet}
          </div>
        </div>
      </main>
      {!driving && <TabBar />}
    </div>
  )
}
