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
          'mx-auto flex h-16 items-center justify-between gap-6 px-4 sm:px-6 lg:grid lg:h-18 lg:grid-cols-[1fr_auto_1fr]',
          !wide && 'max-w-6xl',
        )}
      >
        <Link
          to="/"
          className="-ml-1.5 flex h-11 items-center gap-1.5 justify-self-start rounded-full pr-2 text-2xl font-bold tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Logo className="size-9" />
          {m.app_name()}
        </Link>
        <nav
          aria-label={m.nav_label()}
          className="hidden items-center gap-1 lg:flex"
        >
          {tabs.map(({ id, icon: Icon, label, active, link }) => (
            <Link
              key={id}
              {...link}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'flex h-11 items-center gap-2 rounded-full px-4 font-medium transition-colors outline-none hover:bg-foreground/6 focus-visible:ring-2 focus-visible:ring-ring',
                active &&
                  'bg-primary-foreground font-semibold text-white hover:bg-primary-foreground dark:bg-secondary dark:hover:bg-secondary [&_svg]:text-primary',
              )}
            >
              <Icon aria-hidden className="size-5" />
              {label}
            </Link>
          ))}
        </nav>
        <SettingsButton className="ml-auto size-11 bg-foreground/5 hover:bg-foreground/10" />
      </div>
    </header>
  )
}
