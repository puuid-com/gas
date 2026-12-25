import { IconChevronDown, IconMapPinFilled } from '@tabler/icons-react'
import { PriceBoard } from './PriceBoard'
import { PlacePicker } from '#/components/PlacePicker'
import { Button } from '#/components/ui/button'
import { cents, hourName, tankSaving } from '#/lib/i18n'
import { adviceFor } from '#/lib/today'
import { m } from '#/paraglide/messages'
import type { Fuel } from '#/lib/stations'
import type { FuelToday, PlaceRef, Today } from '#/lib/today'

function headline(fuel: FuelToday | undefined) {
  switch (fuel?.standing?.level) {
    case 'low':
      return m.today_low()
    case 'usual':
      return m.today_usual()
    case 'high':
      return m.today_high()
    default:
      return m.today_unknown()
  }
}

/** What to do about it, or how today compares when there's nothing to do. */
function adviceText(fuel: FuelToday, hour: number) {
  const { standing } = fuel
  const advice = adviceFor(fuel, hour)
  if (advice.kind === 'wait') {
    const at = hourName(advice.hour)
    return standing?.level === 'low'
      ? m.today_low_wait({ hour: at })
      : m.today_wait({
          hour: at,
          amount: cents(advice.cents),
          tank: tankSaving(advice.cents),
        })
  }
  if (advice.kind === 'cheapest-hour') return m.today_cheapest_hour()
  if (!standing) return null
  const percent = (share: number) => Math.min(99, Math.round(share * 100))
  const { days } = standing
  if (standing.level === 'low')
    return m.today_dearer({ days, percent: percent(standing.dearer) })
  if (standing.level === 'high')
    return m.today_cheaper({ days, percent: percent(standing.cheaper) })
  return m.today_whenever()
}

/** Is it a good time to fill up here? The answer, then the prices. */
export function Hero({
  today,
  fuel,
  onFuel,
  onPlace,
  nearMe,
  children,
}: {
  today?: Today | null
  fuel: Fuel
  onFuel: (fuel: Fuel) => void
  onPlace: (place?: PlaceRef) => void
  /** The place comes from where they are, rather than from a choice. */
  nearMe: boolean
  /** The map, once there is one, over the sky and under the rest. */
  children?: React.ReactNode
}) {
  const now = today?.fuels[fuel]
  const mood = now?.standing?.level ?? 'usual'
  const place = today?.place.name || m.whole_province()
  const advice = now && adviceText(now, today.hour)
  return (
    <section
      className="relative isolate overflow-hidden pt-[calc(4.25rem+env(safe-area-inset-top))] md:pt-[calc(5.5rem+env(safe-area-inset-top))] lg:pt-30"
      style={{
        background: `linear-gradient(var(--sky-${mood}-top), var(--sky-${mood}-end))`,
      }}
    >
      {children}
      {/* Clicks beside the text are for the map. */}
      <div className="pointer-events-none mx-auto max-w-6xl px-4 pb-66 sm:px-6 md:pb-14 lg:pb-16">
        <div className="*:pointer-events-auto md:max-w-[46%] lg:max-w-116">
          <PlacePicker
            onPick={onPlace}
            trigger={
              <Button
                variant="outline"
                className="mb-3 h-11 max-w-[calc(100%-5rem)] gap-2 border-0 bg-card px-3.5 text-[15px] shadow-card md:mb-5 md:max-w-full"
                aria-label={m.place_change({ place })}
              >
                <IconMapPinFilled
                  aria-hidden
                  className={nearMe ? 'text-user' : undefined}
                />
                <span className="truncate">{place}</span>
                <IconChevronDown aria-hidden className="size-4" />
              </Button>
            }
          />
          <h1 className="max-w-[15ch] text-4xl leading-[1.02] font-bold tracking-[-0.035em] text-balance min-[375px]:text-[2.625rem] sm:text-5xl lg:text-6xl xl:text-7xl">
            {headline(now)}
          </h1>
          {advice && (
            <p className="mt-3 max-w-lg text-[1.0625rem] leading-snug text-pretty md:mt-4 md:text-lg lg:text-xl">
              {advice}
            </p>
          )}
          <PriceBoard
            fuels={today?.fuels}
            value={fuel}
            onChange={onFuel}
            className="mt-5 md:mt-7"
          />
        </div>
      </div>
    </section>
  )
}
