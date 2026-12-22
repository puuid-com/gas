import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'

/** What a row usually takes, until it is measured. */
const ROW_HEIGHT = 75

/** Rows by the hundred under a heading, drawn only as they come into view. */
export function RowList<T>({
  rows,
  keyOf,
  header,
  about,
  children,
}: {
  rows: ReadonlyArray<T>
  keyOf: (row: T) => string
  /** Scrolls away with the rows. */
  header: React.ReactNode
  /** What the rows are about; another list starts from the top. */
  about?: unknown
  children: (row: T, index: number) => React.ReactNode
}) {
  // The virtualizer changes behind a stable instance, which the compiler's
  // memoization can't see.
  'use no memo'
  const scroller = useRef<HTMLDivElement>(null)
  const head = useRef<HTMLDivElement>(null)
  const [headHeight, setHeadHeight] = useState(0)

  useLayoutEffect(() => {
    const element = head.current
    if (!element) return
    const measure = () => setHeadHeight(element.offsetHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    scroller.current?.scrollTo({ top: 0 })
  }, [about])

  // react-doctor-disable-next-line react-hooks-js/incompatible-library
  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => scroller.current,
    estimateSize: () => ROW_HEIGHT,
    getItemKey: (index) => keyOf(rows[index]),
    scrollMargin: headHeight,
    overscan: 6,
  })

  return (
    <div
      ref={scroller}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3 max-lg:pb-20"
    >
      <div ref={head}>{header}</div>
      {rows.length > 0 && (
        <ol className="relative" style={{ height: virtualizer.getTotalSize() }}>
          {virtualizer.getVirtualItems().map((item) => (
            <li
              key={item.key}
              ref={virtualizer.measureElement}
              data-index={item.index}
              aria-setsize={rows.length}
              aria-posinset={item.index + 1}
              className="absolute inset-x-2 top-0"
              style={{
                transform: `translateY(${item.start - headHeight}px)`,
              }}
            >
              {children(rows[item.index], item.index)}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
