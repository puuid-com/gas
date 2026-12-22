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
import { initTheme, themeScript } from '#/stores/theme'

import { getLocale, getTextDirection } from '#/paraglide/runtime'
import { m } from '#/paraglide/messages'

import font from '@fontsource-variable/radio-canada/files/radio-canada-latin-wght-normal.woff2?url'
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
      { name: 'theme-color', content: '#f7f7f4' },
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
      { name: 'apple-mobile-web-app-title', content: m.app_name() },
    ],
    links: [
      // Fetched with the page rather than after the stylesheet, so text
      // doesn't paint in a fallback font and then shift.
      {
        rel: 'preload',
        href: font,
        as: 'font',
        type: 'font/woff2',
        crossOrigin: 'anonymous' as const,
      },
      { rel: 'stylesheet', href: appCss },
      { rel: 'manifest', href: '/manifest.webmanifest' },
      { rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' },
      { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
    ],
  }),
  shellComponent: RootDocument,
})

/** The page stays readable while the next one loads; a slow one says so. */
function LoadingBar() {
  const pending = useRouterState({ select: (s) => s.status === 'pending' })
  if (!pending) return null
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-1 overflow-hidden opacity-100 transition-opacity delay-200 duration-150 starting:opacity-0"
    >
      <span className="sr-only">{m.loading_prices()}</span>
      <span
        aria-hidden
        className="loading-bar block h-full w-2/5 rounded-full"
      />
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
        {children}
        <LoadingBar />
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
