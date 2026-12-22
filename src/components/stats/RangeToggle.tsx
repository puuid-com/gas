import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import {
  useHistorySearch,
  useSetHistorySearch,
} from '#/hooks/use-history-search'
import { RANGES } from '#/lib/history'
import { m } from '#/paraglide/messages'
import type { Range } from '#/lib/history'

function rangeLabel(range: Range) {
  switch (range) {
    case '1w':
      return m.range_1w()
    case '1m':
      return m.range_1m()
    case '3m':
      return m.range_3m()
    case '1y':
      return m.range_1y()
  }
}

/** How far back the page looks. */
export function RangeToggle() {
  const { range } = useHistorySearch()
  const setSearch = useSetHistorySearch()
  return (
    <ToggleGroup
      type="single"
      value={range}
      onValueChange={(value) => {
        if (value) void setSearch({ range: value as Range })
      }}
      aria-label={m.history_range()}
      className="w-full sm:w-fit"
    >
      {RANGES.map((r) => (
        <ToggleGroupItem key={r} value={r} className="flex-1 px-2 sm:px-4">
          {rangeLabel(r)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
