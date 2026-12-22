import { IconChevronDown } from '@tabler/icons-react'
import { createFileRoute } from '@tanstack/react-router'

import changelog from '../../../CHANGELOG.md?raw'
import { previews } from '#/components/changelog/previews'
import { PageTitle } from '#/components/layout/PageTitle'
import { Badge } from '#/components/ui/badge'
import { Button } from '#/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '#/components/ui/collapsible'
import { parseChangelog } from '#/lib/changelog'
import { formatDay } from '#/lib/dates'
import type { ChangelogEntry } from '#/lib/changelog'
import { appVersion } from '#/lib/version'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'

const entries = parseChangelog(changelog)

export const Route = createFileRoute('/_site/changelog')({
  head: () => ({
    meta: [
      { title: `${m.changelog_title()} — ${m.app_name()}` },
      { name: 'description', content: m.seo_changelog_description() },
    ],
  }),
  component: Changelog,
})

/** Release notes; long ones show their first bullets and fold the rest. */
function Notes({ html, more }: Pick<ChangelogEntry, 'html' | 'more'>) {
  if (!more)
    return <div className="notes" dangerouslySetInnerHTML={{ __html: html }} />
  // The fold can cut a list in two: the halves meet with the usual gap
  // between bullets, and a section heading after the fold keeps its space.
  return (
    <Collapsible className="group/notes">
      <div className="notes" dangerouslySetInnerHTML={{ __html: html }} />
      {/* Mounted while closed so the full notes stay in the server HTML. */}
      <CollapsibleContent forceMount className="data-[state=closed]:hidden">
        <div
          className="notes pt-2 [&>h3:first-child]:mt-4"
          dangerouslySetInnerHTML={{ __html: more.html }}
        />
      </CollapsibleContent>
      <CollapsibleTrigger asChild>
        <Button variant="secondary" size="sm" className="mt-4">
          <span className="group-data-[state=open]/notes:hidden">
            {m.changelog_show_all({ count: more.count })}
          </span>
          <span className="group-data-[state=closed]/notes:hidden">
            {m.changelog_show_fewer()}
          </span>
          <IconChevronDown
            data-icon="inline-end"
            className="group-data-[state=open]/notes:rotate-180"
          />
        </Button>
      </CollapsibleTrigger>
    </Collapsible>
  )
}

function Changelog() {
  const locale = getLocale()

  return (
    <section className="mx-auto grid max-w-4xl gap-4 px-4 pt-4 pb-12 sm:px-6 lg:gap-6 lg:pt-10">
      <PageTitle title={m.changelog_title()}>
        <p className="max-w-prose text-lg leading-snug text-pretty">
          {m.changelog_description()}
        </p>
      </PageTitle>
      {entries.map((entry) => {
        const Preview = previews[entry.id] as
          (typeof previews)[string] | undefined
        return (
          <article
            key={entry.id}
            id={entry.id}
            aria-labelledby={`title-${entry.id}`}
            className="grid scroll-mt-20 gap-x-8 gap-y-4 rounded-3xl bg-card p-5 shadow-card sm:p-6 md:grid-cols-[8rem_minmax(0,1fr)] lg:p-8"
          >
            <div>
              <h2
                id={`title-${entry.id}`}
                className="text-xl leading-tight font-bold tracking-tight"
              >
                <a
                  href={`#${entry.id}`}
                  className="rounded-sm outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {entry.id}
                </a>
              </h2>
              <time
                dateTime={entry.date}
                className="mt-0.5 block text-[13px] text-muted-foreground"
              >
                {formatDay(entry.date, locale)}
              </time>
              {entry.id === appVersion && (
                <Badge className="mt-2.5">{m.changelog_latest()}</Badge>
              )}
            </div>
            <div className="min-w-0">
              <Notes html={entry.html} more={entry.more} />
              {Preview && <Preview />}
            </div>
          </article>
        )
      })}
    </section>
  )
}
