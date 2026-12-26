import { IconChevronDown, IconMapPinFilled } from '@tabler/icons-react'
import { WeekRoad } from './WeekRoad'
import { PlacePicker } from '#/components/PlacePicker'
import { PriceMove, PumpPrice } from '#/components/PumpPrice'
import { Button } from '#/components/ui/button'
import { NativeSelect, NativeSelectOption } from '#/components/ui/native-select'
import { cents, fuelLabel, hourName, price, tankSaving } from '#/lib/i18n'
import { FUELS } from '#/lib/stations'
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

/** From this hour on, people call it tonight. */
const EVENING = 17

/** What to do about it, or how today compares when there's nothing to do. */
function adviceText(fuel: FuelToday, hour: number) {
  const { standing } = fuel
  const advice = adviceFor(fuel, hour)
  if (advice.kind === 'wait') {
    const at = hourName(advice.hour)
    if (standing?.level === 'low') return m.today_low_wait({ hour: at })
    const tonight = advice.hour === 0 || advice.hour >= EVENING
    return (tonight ? m.today_wait_tonight : m.today_wait)({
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

/** Today's price on its sign, and how it got there. */
function TodaySign({ fuel, lowest }: { fuel: FuelToday; lowest?: number }) {
  const { day, sevenDays } = fuel
  // The first week, there's only yesterday to compare with.
  const [change, since, same] =
    sevenDays == null
      ? [day, m.today_since(), m.today_same()]
      : [sevenDays, m.today_week(), m.today_week_same()]
  return (
    <div className="mt-4 flex items-center gap-4 md:hidden">
      <PumpPrice
        price={fuel.price}
        unit
        className="rounded-xl border-3 border-primary-foreground bg-primary px-3 py-2 text-[2.75rem] text-primary-foreground shadow-float"
      />
      <p className="text-[15px] leading-tight">
        <span className="block font-semibold">{m.sign_typical()}</span>
        {change === 0 && same}
        {!!change && (
          <PriceMove change={change} className="whitespace-normal">
            {since}
          </PriceMove>
        )}
        {lowest != null && (
          <span className="block">
            {m.sign_lowest({ price: price(lowest) })}
          </span>
        )}
      </p>
    </div>
  )
}

/**
 * Is it a good time to fill up here? The answer in the sky, the week's prices
 * on the road under it, then the map.
 */
export function Hero({
  today,
  fuel,
  onFuel,
  onPlace,
  lowest,
  nearMe,
  children,
}: {
  today?: Today | null
  fuel: Fuel
  onFuel: (fuel: Fuel) => void
  onPlace: (place?: PlaceRef) => void
  /** The price at the cheapest station there. */
  lowest?: number
  /** The place comes from where they are, rather than from a choice. */
  nearMe: boolean
  /** The map, once there is one: it fills the ground, from `--climb` down. */
  children?: React.ReactNode
}) {
  const now = today?.fuels[fuel]
  const mood = now?.standing?.level ?? 'usual'
  const place = today?.place.name || m.whole_province()
  const advice = now && adviceText(now, today.hour)
  return (
    <section className="isolate flex min-h-[calc(100svh-4rem-env(safe-area-inset-bottom))] flex-col overflow-hidden bg-(--map-land) [--climb:2.75rem] md:[--climb:4.25rem] lg:min-h-svh">
      {/* Clicks under the road are for the map. */}
      <div className="pointer-events-none relative pt-[calc(4.25rem+env(safe-area-inset-top))] md:pt-[calc(5.5rem+env(safe-area-inset-top))] lg:pt-28">
        {/* The road takes it down to the ground. */}
        <div
          className="absolute inset-x-0 top-0 bottom-(--climb) -z-10"
          style={{
            background: `linear-gradient(var(--sky-${mood}-top), var(--sky-${mood}-end))`,
          }}
        />
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="*:pointer-events-auto">
            <div className="mb-3 flex gap-2 md:mb-5">
              <PlacePicker
                onPick={onPlace}
                trigger={
                  <Button
                    variant="outline"
                    className="h-11 min-w-0 shrink gap-2 border-0 bg-card px-3.5 text-[15px] shadow-card"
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
              <NativeSelect
                aria-label={m.fuel_label()}
                value={fuel}
                onChange={(event) => onFuel(event.target.value as Fuel)}
                className="shrink-0 rounded-full bg-card shadow-card lg:[&_select]:text-[15px] [&_select]:bg-transparent [&_select]:font-semibold"
              >
                {FUELS.map((id) => (
                  <NativeSelectOption
                    key={id}
                    value={id}
                    disabled={today != null && !today.fuels[id]}
                  >
                    {fuelLabel(id)}
                  </NativeSelectOption>
                ))}
              </NativeSelect>
            </div>
            <h1 className="max-w-[15ch] text-4xl leading-[1.02] font-bold tracking-[-0.035em] text-balance min-[375px]:text-[2.625rem] sm:text-5xl md:max-w-none lg:text-6xl xl:text-7xl">
              {headline(now)}
            </h1>
            {advice && (
              <p className="mt-3 max-w-lg text-[1.0625rem] leading-snug text-pretty md:mt-4 md:max-w-[60%] md:text-lg lg:text-xl">
                {advice}
              </p>
            )}
            {now && <TodaySign fuel={now} lowest={lowest} />}
          </div>
          <WeekRoad
            fuel={now}
            hour={today?.hour ?? 0}
            lowest={lowest}
            mood={mood}
            className="mt-19 md:mt-24"
          />
        </div>
      </div>
      {/* What's left of the screen, up to under the road at its highest. */}
      <div className="relative -z-10 -mt-(--climb) min-h-[calc(var(--climb)+11.5rem)] flex-1 md:min-h-[calc(var(--climb)+16.25rem)]">
        {children}
      </div>
    </section>
  )
}
