import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { fuelLabel } from '#/lib/i18n'
import { FUELS } from '#/lib/stations'
import { cn } from '#/lib/utils'
import { setScope } from '#/stores/scope'
import { m } from '#/paraglide/messages'
import type { Fuel } from '#/lib/stations'

/** Which fuel the page is about. The choice holds for every other page too. */
export function FuelToggle({
  value,
  onChange,
  className,
}: {
  value: Fuel
  onChange: (fuel: Fuel) => void
  className?: string
}) {
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(next) => {
        if (!next) return
        setScope({ fuel: next as Fuel })
        onChange(next as Fuel)
      }}
      aria-label={m.fuel_label()}
      className={cn('w-full', className)}
    >
      {FUELS.map((fuel) => (
        <ToggleGroupItem
          key={fuel}
          value={fuel}
          className="h-10 flex-1 px-2 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:shadow-none sm:px-4"
        >
          {fuelLabel(fuel)}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
