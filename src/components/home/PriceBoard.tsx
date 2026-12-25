import { IconCircleCheckFilled } from '@tabler/icons-react'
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
  const day = fuels?.[value]?.day
  return (
    <div
      className={cn(
        'dark rounded-2xl bg-card p-1.5 text-card-foreground shadow-float',
        className,
      )}
    >
      <fieldset className="grid min-w-0 grid-cols-3 gap-1">
        <legend className="sr-only">{m.today_prices()}</legend>
        {FUELS.map((fuel) => {
          const today = fuels?.[fuel]
          const chosen = fuel === value
          return (
            <label
              key={fuel}
              className={cn(
                'relative grid min-w-0 content-center gap-1 rounded-lg px-2 py-2.5 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-ring min-[375px]:px-3 sm:px-4 sm:py-3 md:max-lg:px-2.5',
                chosen
                  ? 'bg-primary text-primary-foreground'
                  : today
                    ? 'cursor-pointer hover:bg-secondary'
                    : 'text-muted-foreground',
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
              <span className="flex items-center justify-between gap-1 text-[15px] leading-tight font-semibold lg:text-lg">
                {fuelLabel(fuel)}
                {chosen && (
                  <IconCircleCheckFilled
                    aria-hidden
                    className="size-4 shrink-0 max-[23.4rem]:hidden lg:size-5"
                  />
                )}
              </span>{' '}
              {today ? (
                <PumpPrice
                  price={today.price}
                  unit
                  className="text-[1.875rem] min-[375px]:text-[2.125rem] sm:text-[2.625rem] md:max-lg:text-[2.125rem]"
                />
              ) : (
                <span className="text-2xl">—</span>
              )}
            </label>
          )
        })}
      </fieldset>
      {day != null && (
        <p
          className={cn(
            'px-2 pt-1.5 pb-1 text-[13px] leading-tight text-muted-foreground min-[375px]:px-3 sm:px-4 sm:text-sm md:max-lg:px-2.5',
            // Under the price it is about.
            value === FUELS[1] && 'text-center',
            value === FUELS[2] && 'text-right',
          )}
        >
          {day === 0 ? (
            m.today_same()
          ) : (
            <PriceMove change={day}>
              <span className="font-normal text-muted-foreground">
                {m.today_since()}
              </span>
            </PriceMove>
          )}
        </p>
      )}
    </div>
  )
}
