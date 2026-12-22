import { IconArrowLeft } from '@tabler/icons-react'
import { Link } from '@tanstack/react-router'
import { PumpPrice } from '#/components/PumpPrice'
import { Button } from '#/components/ui/button'
import { useAppSearch, useSetSearch } from '#/hooks/use-app-search'
import { useFuelStats } from '#/hooks/use-stations'
import { price, stationsCount } from '#/lib/i18n'
import { QUEBEC_BOUNDS, moveMap, setFound } from '#/stores/map'
import { m } from '#/paraglide/messages'

/** Every region with its lowest price, the cheapest first. */
export function RegionList() {
  const { regions, province } = useFuelStats()
  const { region: chosen } = useAppSearch()
  const setSearch = useSetSearch()
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3 max-lg:pb-20">
      <div className="flex items-center gap-2 px-3 pt-2 pb-2 lg:pt-4">
        <Button
          variant="ghost"
          size="icon"
          aria-label={m.back_to_list()}
          onClick={() => void setSearch({ tab: 'stations' })}
        >
          <IconArrowLeft className="size-6" />
        </Button>
        <h2 className="text-xl font-bold tracking-tight">
          {m.regions_choose()}
        </h2>
      </div>
      <ul className="grid px-2">
        {province && (
          <Region
            name={m.whole_province()}
            count={province.count}
            middle={province.median}
            low={province.min}
            chosen={!chosen}
          />
        )}
        {regions.map((stat) => (
          <Region
            key={stat.region}
            region={stat.region}
            name={stat.region}
            count={stat.count}
            middle={stat.median}
            low={stat.min}
            chosen={stat.region === chosen}
          />
        ))}
      </ul>
    </div>
  )
}

function Region({
  region,
  name,
  count,
  middle,
  low,
  chosen,
}: {
  /** Left out for all of Quebec. */
  region?: string
  name: string
  count: number
  middle: number
  low: number
  chosen: boolean
}) {
  return (
    <li className="relative flex items-center gap-4 rounded-2xl px-3 py-2.5 transition-colors hover:bg-muted">
      <div className="min-w-0 flex-1">
        <Link
          from="/map"
          to="/map"
          search={(prev) => ({
            ...prev,
            region,
            city: undefined,
            station: undefined,
            tab: 'stations',
            view: 'map',
          })}
          aria-current={chosen || undefined}
          className="block truncate font-semibold outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
          onClick={() => {
            setFound({})
            if (!region) moveMap(QUEBEC_BOUNDS)
          }}
        >
          {name}
        </Link>
        <p className="truncate text-[13px] text-muted-foreground">
          {stationsCount(count)} · {m.regions_middle({ price: price(middle) })}
        </p>
      </div>
      <span className="text-[13px] text-muted-foreground">
        {m.regions_from()}
      </span>
      <PumpPrice price={low} className="text-[1.7rem]" />
    </li>
  )
}
