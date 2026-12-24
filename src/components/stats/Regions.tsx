import { Card } from '#/components/Card'
import { Sparkline } from '#/components/charts/Sparkline'
import { ColumnMove } from '#/components/PumpPrice'
import { Table } from '#/components/ui/table'
import { usePickPlace } from '#/hooks/use-history-search'
import { QUEBEC } from '#/lib/history'
import { price } from '#/lib/i18n'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { RegionSummary } from '#/lib/history'

/** Every region's price now and how it got there. */
export function RegionsCard({
  regions,
  selected,
}: {
  /** The cheapest first, all of Quebec among them. */
  regions: ReadonlyArray<RegionSummary>
  selected?: string
}) {
  const own = regions.filter((r) => r.region !== QUEBEC)
  const [cheap, dear] = [own.at(0), own.at(-1)]
  return (
    <Card
      title={m.regions_title()}
      className="max-[360px]:px-3"
      answer={
        cheap &&
        dear &&
        m.regions_answer({
          cheap: cheap.region,
          low: price(cheap.median),
          dear: dear.region,
          high: price(dear.median),
        })
      }
    >
      <Table className="figures border-separate border-spacing-0 text-base">
        <thead>
          <tr className="text-right text-[13px] text-muted-foreground *:pb-2 *:pl-1 min-[375px]:*:pl-2 *:font-medium">
            <th scope="col" className="pl-0! text-left">
              {m.history_region()}
            </th>
            <th scope="col">{m.history_price()}</th>
            <th scope="col">{m.regions_24h()}</th>
            <th scope="col">{m.stale_days({ days: 7 })}</th>
            <th scope="col">{m.stale_days({ days: 30 })}</th>
          </tr>
        </thead>
        <tbody>
          {regions.map((region) => (
            <RegionRow
              key={region.region}
              region={region}
              selected={region.region === selected}
            />
          ))}
        </tbody>
      </Table>
    </Card>
  )
}

function RegionRow({
  region: { region, median, trend, day, week, month },
  selected,
}: {
  region: RegionSummary
  selected: boolean
}) {
  const pickPlace = usePickPlace()
  const all = region === QUEBEC
  return (
    <tr
      className={cn(
        'relative transition-colors *:border-t *:py-2.5 *:pl-1 min-[375px]:*:pl-2 hover:bg-muted',
        selected && 'bg-muted',
      )}
    >
      <th scope="row" className="min-w-20 pl-0! text-left font-medium sm:w-1/2">
        <span className="grid grid-cols-1 items-center gap-x-6 gap-y-1.5 sm:grid-cols-[minmax(0,1fr)_9rem]">
          <button
            type="button"
            aria-pressed={selected}
            onClick={() => void pickPlace({ region: all ? undefined : region })}
            // The whole row is the button.
            className={cn(
              'text-left text-sm leading-tight wrap-anywhere outline-none min-[375px]:text-[15px] after:absolute after:inset-0 focus-visible:after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring',
              all && 'font-bold',
            )}
          >
            {region || m.whole_province()}
          </button>
          <Sparkline values={trend} className="mx-1 h-5 max-w-28 sm:mr-8" />
        </span>
      </th>
      <td className="text-right font-bold">{price(median)}</td>
      {Object.entries({ day, week, month }).map(([since, change]) => (
        <td key={since} className="text-right text-[13px]">
          <ColumnMove change={change} />
        </td>
      ))}
    </tr>
  )
}
