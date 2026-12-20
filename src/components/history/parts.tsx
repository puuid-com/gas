import { Suspense, useState } from 'react'
import { IconArrowDownRight, IconArrowUpRight } from '@tabler/icons-react'
import { Button } from '#/components/ui/button'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '#/components/ui/collapsible'
import { formatSignedCents } from '#/lib/format'
import { price } from '#/lib/i18n'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { Levels } from '#/lib/price-patterns'

/** A price move, coloured like the map: green when cheaper, red when pricier. */
export function Delta({ cents: move }: { cents: number }) {
  // Half a cent is a rounding of the median, not a move.
  const flat = Math.abs(move) < 0.5
  const Icon = move < 0 ? IconArrowDownRight : IconArrowUpRight
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 align-middle tabular-nums',
        flat
          ? 'text-muted-foreground'
          : move < 0
            ? 'text-price-saving'
            : 'text-destructive',
      )}
    >
      {!flat && <Icon aria-hidden className="size-[1.1em]" />}
      {formatSignedCents(move, getLocale())}
    </span>
  )
}

export function Section({
  title,
  caption,
  aside,
  children,
}: {
  title: string
  caption?: React.ReactNode
  /** Controls for this section only. */
  aside?: React.ReactNode
  children?: React.ReactNode
}) {
  return (
    <section className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
          {caption && (
            <p className="text-sm text-muted-foreground">{caption}</p>
          )}
        </div>
        {aside}
      </div>
      {children}
    </section>
  )
}

const CHART_HEIGHT = {
  trend: 'h-56 sm:h-72',
  moves: 'h-32',
  comparison: 'h-64',
  spread: 'h-60',
}

/** Only the plot waits for Recharts. Its axes occupy the same space from first paint. */
export function ChartSlot({
  size,
  children,
}: {
  size: keyof typeof CHART_HEIGHT
  children?: React.ReactNode
}) {
  return (
    <div className={cn('w-full', CHART_HEIGHT[size])}>
      <Suspense fallback={<ChartGrid />}>{children ?? <ChartGrid />}</Suspense>
    </div>
  )
}

function ChartGrid() {
  return (
    <div
      aria-busy="true"
      aria-label={m.loading_prices()}
      className="flex h-full flex-col justify-between py-6"
    >
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <span aria-hidden className="h-2 w-7 bg-foreground/8" />
          <span aria-hidden className="flex-1 border-t" />
        </div>
      ))}
    </div>
  )
}

/** A colour or line and what it stands for. */
export function Key({
  mark,
  children,
}: {
  mark: string
  children: React.ReactNode
}) {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden className={cn('size-2.5 shrink-0', mark)} />
      {children}
    </span>
  )
}

/** What the three price colours mean here, in prices. */
export function LevelKeys({ levels }: { levels: Levels }) {
  if (!Number.isFinite(levels.low)) return null
  return (
    <>
      <Key mark="bg-tier-0">
        {m.history_key_low({ price: price(levels.low) })}
      </Key>
      <Key mark="bg-tier-2">{m.history_key_usual()}</Key>
      <Key mark="bg-tier-4">
        {m.history_key_high({ price: price(levels.high) })}
      </Key>
    </>
  )
}

export function Keys({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
      {children}
    </div>
  )
}

/** A chart's numbers, behind a button. */
export function Numbers({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <Button variant="outline" size="sm">
          {open ? m.history_numbers_hide() : m.history_steps()}
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-3 max-h-96 overflow-y-auto border">
        {children}
      </CollapsibleContent>
    </Collapsible>
  )
}
