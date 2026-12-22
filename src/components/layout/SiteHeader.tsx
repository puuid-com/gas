import { Link } from '@tanstack/react-router'
import { useTabs } from './nav'
import { SettingsButton } from './SettingsButton'
import { Logo } from '#/components/Logo'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'

/**
 * The name, the site's four pages and the settings. Phones have the pages at
 * the bottom of the screen instead (TabBar).
 */
export function SiteHeader({
  className,
  wide = false,
}: {
  className?: string
  /** Edge to edge, above the map. */
  wide?: boolean
}) {
  const tabs = useTabs()
  return (
    <header className={cn('z-40 pt-[env(safe-area-inset-top)]', className)}>
      <div
        className={cn(
          'mx-auto flex h-16 items-center gap-6 px-4 sm:px-6',
          !wide && 'max-w-6xl',
        )}
      >
        <Link
          to="/"
          className="flex items-center gap-1.5 rounded-full pr-2 text-xl font-bold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Logo />
          {m.app_name()}
        </Link>
        <nav
          aria-label={m.nav_label()}
          className="hidden flex-1 items-center gap-1 lg:flex"
        >
          {tabs.map(({ id, icon: Icon, label, active, link }) => (
            <Link
              key={id}
              {...link}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-10 items-center gap-2 rounded-full px-4 text-[15px] font-medium transition-colors outline-none hover:bg-foreground/6 focus-visible:ring-2 focus-visible:ring-ring',
                active &&
                  'bg-primary font-semibold text-primary-foreground hover:bg-primary',
              )}
            >
              <Icon aria-hidden className="size-5" />
              {label}
            </Link>
          ))}
        </nav>
        <SettingsButton className="ml-auto" />
      </div>
    </header>
  )
}
