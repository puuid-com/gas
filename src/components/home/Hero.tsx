import { IconChevronDown, IconMapPinFilled } from '@tabler/icons-react'
import { PriceBoard } from './PriceBoard'
import { Foreground, Landscape } from './Scenery'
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
}: {
  today?: Today | null
  fuel: Fuel
  onFuel: (fuel: Fuel) => void
  onPlace: (place?: PlaceRef) => void
  /** The place comes from where they are, rather than from a choice. */
  nearMe: boolean
}) {
  const now = today?.fuels[fuel]
  const mood = now?.standing?.level ?? 'usual'
  const place = today?.place.name || m.whole_province()
  const advice = now && adviceText(now, today.hour)
  return (
    <section
      className="relative isolate overflow-hidden pt-[calc(5rem+env(safe-area-inset-top))] lg:pt-28"
      style={{
        background: `linear-gradient(var(--sky-${mood}-top), var(--sky-${mood}-end))`,
      }}
    >
      <Landscape mood={mood} />
      <div className="mx-auto grid max-w-6xl gap-x-16 gap-y-7 px-4 sm:px-6 lg:grid-cols-[1fr_27rem] lg:items-end">
        <div className="lg:self-start lg:pb-60">
          <PlacePicker
            onPick={onPlace}
            trigger={
              <Button
                variant="outline"
                className="mb-5 max-w-full border-transparent bg-card pr-3 pl-3 shadow-card"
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
          <h1 className="text-[clamp(2.25rem,10.5vw,3rem)] leading-[1.04] font-bold tracking-[-0.03em] text-balance lg:text-7xl">
            {headline(now)}
          </h1>
          {advice && (
            <p className="mt-4 max-w-lg text-lg leading-snug text-pretty lg:text-xl">
              {advice}
            </p>
          )}
        </div>
        <div className="mx-auto w-full max-w-md">
          <PriceBoard fuels={today?.fuels} value={fuel} onChange={onFuel} />
          <div
            aria-hidden
            className="mx-auto flex h-24 w-2/3 justify-between *:w-2.5 *:bg-foreground lg:h-44 dark:*:bg-segment"
          >
            <span />
            <span />
          </div>
        </div>
      </div>
      <Foreground />
    </section>
  )
}
