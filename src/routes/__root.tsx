import { useEffect } from 'react'
import {
  HeadContent,
  ScriptOnce,
  Scripts,
  createRootRouteWithContext,
  useRouterState,
} from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { TanStackDevtools } from '@tanstack/react-devtools'

import TanStackQueryDevtools from '#/integrations/tanstack-query/devtools'
import { Toaster } from '#/components/ui/sonner'
import { TooltipProvider } from '#/components/ui/tooltip'
import { initTheme, themeScript } from '#/stores/theme'

import { getLocale, getTextDirection } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'

import geistMono from '@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2?url'
import geist from '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2?url'
import appCss from '../styles.css?url'

import type { QueryClient } from '@tanstack/react-query'

interface MyRouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<MyRouterContext>()({
  beforeLoad: async () => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('lang', getLocale())
    }
  },

  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      {
        name: 'viewport',
        content:
          'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content',
      },
      { title: `${m.app_name()} — ${m.app_description()}` },
      { name: 'description', content: m.app_description() },
      { name: 'theme-color', content: '#ffffff' },
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      {
        name: 'apple-mobile-web-app-status-bar-style',
        content: 'black-translucent',
      },
      { name: 'apple-mobile-web-app-title', content: m.app_name() },
    ],
    links: [
      // Fetched with the page rather than after the stylesheet, so text
      // doesn't paint in a fallback font and then shift.
      ...[geist, geistMono].map((href) => ({
        rel: 'preload',
        href,
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous' as const,
      })),
      { rel: 'stylesheet', href: appCss },
      { rel: 'manifest', href: '/manifest.webmanifest' },
      { rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
    ],
  }),
  shellComponent: RootDocument,
})

/** Keep the previous page readable while the history loader changes place or period. */
function HistoryProgress() {
  const pending = useRouterState({
    select: (state) =>
      state.status === 'pending' && state.location.pathname === '/history',
  })
  if (!pending) return null
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),0.75rem)] z-50 mx-auto w-fit border bg-background px-3 py-2 text-xs shadow-sm transition-opacity delay-200 duration-0 starting:opacity-0"
    >
      {m.loading_prices()}
    </div>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  useEffect(() => initTheme(), [])

  return (
    <html lang={getLocale()} dir={getTextDirection()} suppressHydrationWarning>
      <head>
        <HeadContent />
        <ScriptOnce children={themeScript} />
      </head>
      <body>
        <TooltipProvider delayDuration={400}>{children}</TooltipProvider>
        <HistoryProgress />
        <Toaster position="top-center" />
        <TanStackDevtools
          config={{ position: 'bottom-left', hideUntilHover: true }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
            TanStackQueryDevtools,
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
