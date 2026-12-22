import { PriceMove, PumpPrice } from '#/components/PumpPrice'
import { fuelLabel } from '#/lib/i18n'
import { FUELS } from '#/lib/stations'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { Fuel } from '#/lib/stations'
import type { Today } from '#/lib/today'

/** The sign by the road: one price per fuel, and the one the page is about. */
export function PriceBoard({
  fuels,
  value,
  onChange,
  className,
}: {
  fuels?: Today['fuels']
  value: Fuel
  onChange: (fuel: Fuel) => void
  className?: string
}) {
  return (
    <fieldset
      className={cn(
        'grid gap-1 rounded-3xl bg-card p-2 text-card-foreground shadow-float',
        className,
      )}
    >
      <legend className="sr-only">{m.today_prices()}</legend>
      {FUELS.map((fuel) => {
        const today = fuels?.[fuel]
        const chosen = fuel === value
        return (
          <label
            key={fuel}
            className={cn(
              'flex min-h-19 items-center gap-3 rounded-2xl px-4 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring',
              chosen
                ? 'bg-primary text-primary-foreground'
                : today && 'cursor-pointer hover:bg-muted',
            )}
          >
            <input
              type="radio"
              name="fuel"
              value={fuel}
              checked={chosen}
              disabled={!today}
              onChange={() => onChange(fuel)}
              className="sr-only"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-lg leading-snug font-semibold">
                {fuelLabel(fuel)}
              </span>
              {today?.day != null && (
                <span className="text-[13px]">
                  {today.day === 0 ? (
                    <span className={cn(!chosen && 'text-muted-foreground')}>
                      {m.today_same()}
                    </span>
                  ) : (
                    <PriceMove
                      change={today.day}
                      className={cn(chosen && 'text-current')}
                    >
                      <span
                        className={cn(
                          'font-normal',
                          !chosen && 'text-muted-foreground',
                        )}
                      >
                        {m.today_since()}
                      </span>
                    </PriceMove>
                  )}
                </span>
              )}
            </span>
            {today ? (
              <PumpPrice price={today.price} className="text-5xl" />
            ) : (
              <span className="text-2xl text-muted-foreground">—</span>
            )}
          </label>
        )
      })}
    </fieldset>
  )
}
