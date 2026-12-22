import { IconChevronRight } from '@tabler/icons-react'
import { RowSkeletons } from '#/components/stations/RowSkeletons'
import { Skeleton } from '#/components/ui/skeleton'
import { cn } from '#/lib/utils'
import { SHEET_ID, SHEET_ROWS } from '#/stores/map'
import { m } from '#/paraglide/messages'

/** A third row only where it leaves enough map above. */
const TALL_ONLY = 'hidden [@media(min-height:48rem)]:block mounted:block'

/** The first few of the list, or their place while they're on their way. */
export function TopRows({
  rows,
}: {
  rows?: ReadonlyArray<React.ReactElement>
}) {
  return (
    <div className="min-h-42 px-2 pb-2 [@media(min-height:48rem)]:min-h-61 mounted:min-h-0">
      {rows ? (
        rows.map((row, i) => (
          <div key={row.key} className={cn(i === SHEET_ROWS - 1 && TALL_ONLY)}>
            {row}
          </div>
        ))
      ) : (
        <>
          <RowSkeletons count={SHEET_ROWS - 1} />
          <div className={TALL_ONLY}>
            <RowSkeletons count={1} />
          </div>
        </>
      )}
    </div>
  )
}

export function SheetFrame({
  children,
  ...props
}: React.ComponentProps<'section'>) {
  return (
    <section
      id={SHEET_ID}
      className="pointer-events-auto relative max-h-[75%] shrink-0 overflow-y-auto overscroll-contain rounded-t-3xl bg-card shadow-float mounted:max-h-full mounted:w-(--side) mounted:rounded-none lg:hidden"
      {...props}
    >
      {children}
    </section>
  )
}

/** What the rows are, and the way to all of them. */
export function Heading({
  title,
  detail,
  onOpen,
}: {
  title: string
  /** Undefined while it's on its way, null when there is none. */
  detail?: string | null
  onOpen?: () => void
}) {
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={m.list_open()}
      className="flex w-full items-center gap-3 rounded-2xl px-5 pb-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset mounted:pt-4"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-lg leading-tight font-bold tracking-tight">
          {title}
        </span>
        {detail !== null && (
          <span className="flex h-5 items-center text-[13px] text-muted-foreground">
            {detail === undefined ? (
              <Skeleton className="h-3 w-40" />
            ) : (
              <span className="truncate">{detail}</span>
            )}
          </span>
        )}
      </span>
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary">
        <IconChevronRight aria-hidden className="size-5" />
      </span>
    </button>
  )
}

/** Shows the sheet can be pulled. */
export function Handle(props: React.ComponentProps<'div'>) {
  return (
    <div
      aria-hidden
      className="grid h-5 touch-none place-items-center mounted:hidden"
      {...props}
    >
      <span className="h-1 w-9 rounded-full bg-input" />
    </div>
  )
}
