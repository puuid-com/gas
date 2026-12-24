import { IconCircle, IconCircleCheckFilled } from '@tabler/icons-react'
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
        'dark grid min-w-0 gap-1 rounded-2xl bg-card p-1.5 text-card-foreground shadow-float sm:p-2',
        className,
      )}
    >
      <legend className="sr-only">{m.today_prices()}</legend>
      {FUELS.map((fuel, i) => {
        const today = fuels?.[fuel]
        const chosen = fuel === value
        return (
          <label
            key={fuel}
            className={cn(
              'relative flex min-h-16 items-center gap-2 rounded-lg px-3 py-1.5 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring sm:gap-3 sm:px-4 md:min-h-19 lg:min-h-21',
              chosen
                ? 'bg-primary text-primary-foreground'
                : today
                  ? 'cursor-pointer hover:bg-secondary'
                  : 'text-muted-foreground',
              !chosen &&
                i > 0 &&
                value !== FUELS[i - 1] &&
                'before:absolute before:inset-x-4 before:-top-0.5 before:border-t before:border-white/15',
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
            {chosen ? (
              <IconCircleCheckFilled
                aria-hidden
                className="size-5 shrink-0 sm:size-6"
              />
            ) : (
              <IconCircle
                aria-hidden
                className="size-5 shrink-0 text-muted-foreground sm:size-6"
              />
            )}
            <span className="min-w-0 flex-1">
              <span className="block text-lg leading-tight font-semibold lg:text-xl">
                {fuelLabel(fuel)}{' '}
              </span>
              {today?.day != null && (
                <span className="mt-0.5 block text-[13px] leading-tight sm:text-sm">
                  {today.day === 0 ? (
                    <span className={cn(!chosen && 'text-muted-foreground')}>
                      {m.today_same()}
                    </span>
                  ) : (
                    <PriceMove
                      change={today.day}
                      className={cn(
                        'whitespace-normal',
                        chosen && 'text-current',
                      )}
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
            </span>{' '}
            {today ? (
              <PumpPrice
                price={today.price}
                unit
                className="text-[2.75rem] sm:text-5xl lg:text-[3.5rem]"
              />
            ) : (
              <span
                className={cn('text-2xl', !chosen && 'text-muted-foreground')}
              >
                —
              </span>
            )}
          </label>
        )
      })}
    </fieldset>
  )
}
