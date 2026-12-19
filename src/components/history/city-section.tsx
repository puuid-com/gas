import { useState } from 'react'
import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { IconSearch } from '@tabler/icons-react'
import { PriceChart } from '#/components/history/lazy-charts'
import { Button } from '#/components/ui/button'
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '#/components/ui/command'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '#/components/ui/popover'
import { useSetHistorySearch } from '#/hooks/use-history-search'
import { findCities, groupCities } from '#/lib/cities'
import { cityHistoryQueryOptions } from '#/lib/history.query'
import { stationsQueryOptions } from '#/lib/stations.query'
import { fuelLabel } from '#/lib/i18n'
import { m } from '#/paraglide/messages'
import type { Fuel, StationsData } from '#/lib/stations'
import type { Range } from '#/lib/history'

type CitySelection = { city: string; fuel: Fuel; range: Range }

export function CitySection({
  city,
  fuel,
  range,
}: Omit<CitySelection, 'city'> & { city?: string }) {
  const setSearch = useSetHistorySearch()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const {
    data: cities,
    isPending,
    isError,
  } = useQuery({ ...stationsQueryOptions, enabled: open, select: selectCities })
  const matches = cities ? findCities(cities.values(), query, 12) : []
  return (
    <section className="grid gap-3">
      <h2 className="text-lg font-semibold tracking-tight">
        {m.history_city()}
      </h2>
      <div className="flex gap-2">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline">
              <IconSearch />
              {m.history_city_search()}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72 p-0">
            <Command shouldFilter={false}>
              <CommandInput
                value={query}
                onValueChange={setQuery}
                placeholder={m.history_city_search()}
              />
              <CommandList>
                {isError ? (
                  <CommandEmpty>{m.error_loading()}</CommandEmpty>
                ) : (
                  query.trim() &&
                  !isPending && <CommandEmpty>{m.no_results()}</CommandEmpty>
                )}
                {matches.map((item) => (
                  <CommandItem
                    key={item.id}
                    value={item.id}
                    onSelect={() => {
                      setSearch({ city: item.id }, { push: true })
                      setOpen(false)
                      setQuery('')
                    }}
                  >
                    {item.name}
                    <span className="ml-auto text-xs text-muted-foreground">
                      {item.region}
                    </span>
                  </CommandItem>
                ))}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {city && (
          <Button
            variant="ghost"
            onClick={() => setSearch({ city: undefined })}
          >
            {m.city_clear()}
          </Button>
        )}
      </div>
      {city && (
        <CityTrend
          city={city}
          fuel={fuel}
          range={range}
          name={cities?.get(city)?.name}
        />
      )}
    </section>
  )
}

const selectCities = (data: StationsData) => groupCities(data.stations)

function CityTrend({
  name: currentName,
  ...input
}: CitySelection & { name?: string }) {
  const { data } = useSuspenseQuery(cityHistoryQueryOptions(input))
  const name = data.at(-1)?.name ?? currentName ?? input.city
  return (
    <div className="grid gap-3">
      <h3 className="font-medium">
        {name} · {fuelLabel(input.fuel)}
      </h3>
      {data.length ? (
        <PriceChart
          data={data.map(({ at, median, quebec, min, max }) => ({
            at,
            median,
            quebec,
            min,
            max,
          }))}
          series={[
            {
              key: 'median',
              label: m.history_region_median({ region: name }),
              role: 'subject',
            },
            { key: 'quebec', label: m.quebec_median(), role: 'reference' },
          ]}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          {m.history_city_empty()}
        </p>
      )}
    </div>
  )
}
