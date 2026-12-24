import { Link } from '@tanstack/react-router'
import { useTabs } from './nav'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'

/** The site's four pages, under the thumb. Wider screens have them up top. */
export function TabBar({ className }: { className?: string }) {
  const tabs = useTabs()
  return (
    <nav
      aria-label={m.nav_label()}
      className={cn(
        'z-40 border-t bg-card pb-[env(safe-area-inset-bottom)] lg:hidden',
        className,
      )}
    >
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {tabs.map(({ id, icon: Icon, label, active, link }) => (
          <li key={id}>
            <Link
              {...link}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'group flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium text-muted-foreground outline-none',
                active && 'font-semibold text-foreground',
              )}
            >
              <span
                className={cn(
                  'grid h-8 w-14 place-items-center rounded-full transition-colors group-active:bg-muted group-focus-visible:ring-2 group-focus-visible:ring-ring',
                  active &&
                    'bg-primary-foreground text-primary group-active:bg-primary-foreground dark:bg-secondary',
                )}
              >
                <Icon aria-hidden className="size-6" />
              </span>
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
