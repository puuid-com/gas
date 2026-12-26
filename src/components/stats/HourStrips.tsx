import { useSuspenseQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Card } from '#/components/Card'
import { Strips } from '#/components/charts/Strips'
import { Button } from '#/components/ui/button'
import { ToggleGroup, ToggleGroupItem } from '#/components/ui/toggle-group'
import { useHistorySearch, usePickPlace } from '#/hooks/use-history-search'
import { useCostco } from '#/hooks/use-costco'
import { useMiddleOf } from '#/hooks/use-stations'
import { formatDay, formatTime, formatWeekday } from '#/lib/format'
import { DAY, withoutStale } from '#/lib/history'
import { placeHoursQueryOptions } from '#/lib/history.query'
import { cents, hourName, hoursText, price } from '#/lib/i18n'
import { clock, dayStart, weekdayOf } from '#/lib/price-patterns'
import {
  dayStrips,
  lowestStretch,
  placeStrips,
  stripScale,
} from '#/lib/price-strips'
import { isCostco } from '#/lib/stations'
import { skyOfDay, skyOver, sunTimes } from '#/lib/sun'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'
import type { LngLat } from '#/lib/geo'
import type { PricePoint } from '#/lib/history'
import type { dailySwing } from '#/lib/price-patterns'
import type { Strip } from '#/lib/price-strips'
import type { Fuel } from '#/lib/stations'

const HOUR = 3600
/** Rows before the button that shows the rest. */
const SHOWN = 10
const PERIODS = [24, 48]

/** A station day by day, or what makes up any other place, hour by hour. */
export function HoursCard({
  points,
  swing,
  region,
}: {
  points: ReadonlyArray<PricePoint>
  swing: ReturnType<typeof dailySwing>
  region?: string
}) {
  const { fuel, city, station } = useHistorySearch()
  if (station) return <StationDaysCard points={points} swing={swing} />
  return (
    <PlaceHoursCard
      key={city ?? region}
      fuel={fuel}
      region={region}
      city={city}
    />
  )
}

/** What each region, town or station of a place charged, hour by hour. */
function PlaceHoursCard({
  fuel,
  region,
  city,
}: {
  fuel: Fuel
  region?: string
  city?: string
}) {
  const { data } = useSuspenseQuery(
    placeHoursQueryOptions({ fuel, region, city }),
  )
  const costco = useCostco()
  const place = useMiddleOf({ region, city })
  const [hours, setHours] = useState(PERIODS[0])
  const [all, setAll] = useState(false)
  const strips = placeStrips(data, hours).filter(
    (s) => costco || data.kind !== 'station' || !isCostco(s.name),
  )
  if (!strips.length) return null

  const locale = getLocale()
  const timeOf = (hour: number) => clock(data.to - (hours - 1 - hour) * HOUR)
  /** An hour on its own, or with its day when two of them go by. */
  const moment = (hour: number, width: 'short' | 'long') => {
    const time = timeOf(hour)
    return hours > 24
      ? `${formatWeekday(weekdayOf(time.noon), locale, width)} ${hourName(time.hour)}`
      : hourName(time.hour)
  }
  const every = hours > 24 ? 12 : 6
  // Each strip begins on the hour, whatever the minute of the checks.
  const from = (Math.floor(data.to / HOUR) - hours + 1) * HOUR
  const sky = place ? skyOver(from, hours, place) : null
  return (
    <Card
      title={m.strips_title()}
      answer={stripsText(strips, hours, (hour) => moment(hour, 'long'))}
      aside={
        <ToggleGroup
          type="single"
          value={String(hours)}
          onValueChange={(value) => {
            if (value) setHours(Number(value))
          }}
          aria-label={m.history_range()}
        >
          {PERIODS.map((n) => (
            <ToggleGroupItem key={n} value={String(n)} className="px-4">
              {m.strips_hours({ hours: n })}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      }
    >
      <Strips
        label={m.strips_title()}
        names="13.5rem"
        rest={m.strips_now()}
        sun={
          place === null
            ? undefined
            : {
                name: <SunName noon={clock(data.to).noon} place={place} />,
                sky,
                now: (data.to - from) / HOUR,
              }
        }
        scale={stripScale(
          withoutStale(strips, (s) => s.stale).map((s) => s.prices),
        )}
        hourTitle={(hour) => moment(hour, 'short')}
        marks={Array.from({ length: hours }, (_, hour) => hour).flatMap(
          (hour) => {
            const time = timeOf(hour)
            // Too close to either end, half the label would be cut off.
            const inside = hour >= hours / 24 && hour <= hours - hours / 24
            return !inside || time.hour % every
              ? []
              : time.hour
                ? [{ hour, label: hourName(time.hour) }]
                : [{ hour, label: dayMark(time.noon), strong: true }]
          },
        )}
        rows={(all ? strips : strips.slice(0, SHOWN)).map((strip) => ({
          id: strip.id,
          label: nameOf(strip),
          name: <PlaceName strip={strip} kind={data.kind} />,
          prices: strip.prices,
          rest: strip.now,
          faded: strip.stale,
          turns: sky?.turns,
        }))}
      />
      {strips.length > SHOWN && (
        <Button
          variant="secondary"
          className="justify-self-start"
          aria-expanded={all}
          onClick={() => setAll(!all)}
        >
          {all ? m.strips_less() : m.strips_all({ count: strips.length })}
        </Button>
      )}
    </Card>
  )
}

/** "jeu. 24" (fr) / "Thu 24" (en). */
const dayMark = (noon: number) =>
  `${formatWeekday(weekdayOf(noon), getLocale(), 'short')} ${new Date(noon * 1000).getUTCDate()}`

const nameOf = ({ name, street }: Strip) =>
  street ? `${name}, ${street}` : name

/** The cheapest now, and the lowest it has been. */
function stripsText(
  strips: ReadonlyArray<Strip>,
  hours: number,
  moment: (hour: number) => string,
) {
  // A low price nobody updated isn't a deal.
  const current = strips.filter((s) => !s.stale)
  const low = lowestStretch(current)
  if (!low) return m.strips_stale()
  const now = current[0].now
  const ties = current.filter((s) => s.now === now).length
  return [
    ties > 1
      ? m.strips_cheapest_many({ price: price(now), count: ties })
      : m.strips_cheapest({ name: nameOf(current[0]), price: price(now) }),
    low.price === now
      ? m.strips_low_now({ hours })
      : m.strips_low({
          hours,
          name: nameOf(low.strip),
          price: price(low.price),
          from: moment(low.start),
          to: moment(low.end),
        }),
  ].join(' ')
}

function PlaceName({
  strip,
  kind,
}: {
  strip: Strip
  kind: 'region' | 'city' | 'station'
}) {
  const pickPlace = usePickPlace()
  return (
    <button
      type="button"
      onClick={() => void pickPlace({ [kind]: strip.id })}
      className="block w-full truncate rounded-md text-left text-[15px] leading-snug outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
    >
      <span className="font-semibold">{strip.name}</span>{' '}
      {strip.stale ? (
        <span className="text-[13px] text-warning">{m.stale_short()}</span>
      ) : (
        strip.street && (
          <span className="text-[13px] text-muted-foreground">
            {strip.street}
          </span>
        )
      )}
    </button>
  )
}

/** When the sun rises and sets that day, once we know where. */
function SunName({ noon, place }: { noon: number; place?: LngLat }) {
  const locale = getLocale()
  const times = place && sunTimes(noon, place)
  const text = times && {
    rise: formatTime(times.rise, locale),
    set: formatTime(times.set, locale),
  }
  return (
    <div className="flex items-baseline gap-x-1.5 leading-snug whitespace-nowrap sm:block">
      <span aria-hidden className="block text-[15px] font-semibold">
        {m.strips_sun()}
      </span>
      {text && (
        <>
          <span aria-hidden className="block text-[13px] text-muted-foreground">
            {m.strips_sun_times(text)}
          </span>
          <span className="sr-only">{m.strips_sun_text(text)}</span>
        </>
      )}
    </div>
  )
}

/** One station, day by day: when it drops, and how low. */
function StationDaysCard({
  points,
  swing,
}: {
  points: ReadonlyArray<PricePoint>
  swing: ReturnType<typeof dailySwing>
}) {
  const locale = getLocale()
  const place = useMiddleOf({ station: useHistorySearch().station })
  const days = dayStrips(points)
  const last = points[points.length - 1].at
  const today = clock(last).noon
  const dayName = (at: number) =>
    at === today
      ? m.history_today()
      : at === today - DAY
        ? m.history_yesterday()
        : `${formatWeekday(weekdayOf(at), locale, 'short')} ${formatDay(at, locale)}`
  return (
    <Card
      title={m.hours_title()}
      answer={
        !swing
          ? m.when_short()
          : !swing.reliable
            ? m.when_flat()
            : [
                m.when_best({
                  when: hoursText(swing),
                  amount: cents(swing.cents),
                }),
                m.hours_true({ lower: swing.lower, total: swing.total }),
              ].join(' ')
      }
    >
      <Strips
        label={m.hours_title()}
        names="9rem"
        rest={m.history_lowest()}
        sun={
          place === null
            ? undefined
            : {
                name: <SunName noon={today} place={place} />,
                sky: place ? skyOfDay(today, place) : null,
                now: (last - dayStart(today)) / HOUR,
              }
        }
        scale={stripScale(days.map((d) => d.prices))}
        hourTitle={hourName}
        marks={[6, 12, 18].map((hour) => ({ hour, label: hourName(hour) }))}
        rows={days.map((day) => ({
          id: day.at,
          label: dayName(day.at),
          name: (
            <span className="block truncate text-[15px] leading-snug font-semibold">
              {dayName(day.at)}
            </span>
          ),
          prices: day.prices,
          rest: day.low,
          turns: place ? skyOfDay(day.at, place).turns : undefined,
        }))}
      />
    </Card>
  )
}
