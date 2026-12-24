import { cn } from '#/lib/utils'

/** A question about gas, its answer in a sentence, and the picture of it. */
export function Card({
  title,
  answer,
  aside,
  heading: Heading = 'h2',
  className,
  children,
}: {
  title: string
  answer?: React.ReactNode
  /** What this card alone can be switched to. */
  aside?: React.ReactNode
  heading?: 'h2' | 'h3'
  className?: string
  children?: React.ReactNode
}) {
  return (
    <section
      className={cn(
        // What's too wide for a phone scrolls by itself, not with the page.
        'grid min-w-0 content-start gap-4 rounded-3xl bg-card p-5 shadow-card *:min-w-0 sm:p-6',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-4">
        <div className="grid max-w-prose gap-1.5">
          <Heading className="text-xl leading-tight font-bold tracking-tight text-balance sm:text-[1.375rem]">
            {title}
          </Heading>
          {answer && (
            <p className="text-pretty text-muted-foreground">{answer}</p>
          )}
        </div>
        {aside}
      </div>
      {children}
    </section>
  )
}
