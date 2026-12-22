import { Link } from '@tanstack/react-router'

import { SOURCE_URL } from '#/lib/stations'
import { appVersion } from '#/lib/version'
import { m } from '#/paraglide/messages'
import { site } from '#/site'

const linkClass =
  'rounded-sm underline-offset-4 transition-colors outline-none hover:text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring'

/** Where the prices come from, help, the site's source, and its version. */
export function SiteFooter() {
  return (
    <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-6 gap-y-2.5 px-4 pt-6 pb-8 text-[13px] text-muted-foreground sm:px-6">
      <span className="whitespace-nowrap">
        {m.footer_rights({
          year: new Date().getFullYear(),
          name: m.app_name(),
        })}
      </span>
      <a href={new URL('/', SOURCE_URL).href} className={linkClass}>
        {m.source_credit()}
      </a>
      <span className="flex flex-wrap gap-x-6 gap-y-2.5 lg:ml-auto">
        <Link to="/support" className={linkClass}>
          {m.support_title()}
        </Link>
        <Link to="/privacy" className={linkClass}>
          {m.privacy_title()}
        </Link>
        {site.repository && (
          <a href={site.repository} className={linkClass}>
            {m.footer_source()}
          </a>
        )}
        <Link
          to="/changelog"
          aria-label={m.app_version_label({ version: appVersion })}
          className={linkClass}
        >
          {m.app_version({ version: appVersion })}
        </Link>
      </span>
    </footer>
  )
}
