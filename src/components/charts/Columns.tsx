import { Plot } from './Plot'
import { middleOf } from './days'
import { cn } from '#/lib/utils'
import type { PlotProps } from './Plot'

export interface Column {
  id: number
  /** Each grows from zero, up or down. */
  bars: ReadonlyArray<{ value: number; className: string }>
}

/** Columns standing on zero, or hanging from it. */
export function Columns({
  columns,
  scale,
  children,
  ...plot
}: Omit<PlotProps, 'xs' | 'children'> & {
  columns: ReadonlyArray<Column>
  /** Drawn over the columns. */
  children?: React.ReactNode
}) {
  const count = columns.length
  return (
    <Plot
      scale={scale}
      xs={columns.map((_, i) => middleOf(i, count))}
      {...plot}
    >
      {({ y }) => (
        <>
          {columns.map(({ id, bars }, i) =>
            bars.map(
              ({ value, className }) =>
                value !== 0 && (
                  <span
                    key={`${id} ${Math.sign(value)}`}
                    aria-hidden
                    className={cn(
                      'absolute max-w-6 -translate-x-1/2',
                      value < 0 ? 'rounded-b-[4px]' : 'rounded-t-[4px]',
                      className,
                    )}
                    style={{
                      left: `${middleOf(i, count)}%`,
                      width: `calc(${100 / count}% - 2px)`,
                      top: `${y(Math.max(value, 0))}%`,
                      bottom: `${100 - y(Math.min(value, 0))}%`,
                    }}
                  />
                ),
            ),
          )}
          <span
            aria-hidden
            className="absolute inset-x-0 border-t border-foreground/40"
            style={{ top: `${y(0)}%` }}
          />
          {children}
        </>
      )}
    </Plot>
  )
}
