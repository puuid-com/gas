import { Outlet, createFileRoute, useMatchRoute } from '@tanstack/react-router'

import { SiteFooter } from '#/components/layout/SiteFooter'
import { SiteHeader } from '#/components/layout/SiteHeader'
import { TabBar } from '#/components/layout/TabBar'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'

// Layout for every page but the map, which fills the screen at `/map`.
export const Route = createFileRoute('/_site')({
  component: SiteLayout,
})

function SiteLayout() {
  // The front page's sky starts behind the header.
  const home = useMatchRoute()({ to: '/' })
  return (
    <div className="flex min-h-dvh flex-col bg-background max-lg:pb-[calc(4rem+env(safe-area-inset-bottom))]">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:ring-2 focus:ring-ring"
      >
        {m.skip_to_content()}
      </a>
      <SiteHeader
        className={cn(
          home
            ? 'absolute inset-x-0 top-0'
            : 'bg-background lg:sticky lg:top-0',
        )}
      />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <SiteFooter />
      <TabBar className="fixed inset-x-0 bottom-0" />
    </div>
  )
}
