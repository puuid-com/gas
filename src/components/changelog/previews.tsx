import {
  IconBriefcase,
  IconChevronDown,
  IconCircle,
  IconCircleCheckFilled,
  IconCurrentLocation,
  IconGasStation,
  IconHandFinger,
  IconHeart,
  IconHistory,
  IconHome,
  IconMapPin,
  IconMapPinFilled,
  IconRoute,
  IconSettings,
  IconTag,
} from '@tabler/icons-react'
import type { ComponentType } from 'react'

import { BeforeAfter, Chip, Figure, Footer, Header, Shot } from './kit'
import { RoadVehicle } from './RoadVehicle'
import quebecRoad from '#/assets/quebec-road.webp'
import { Logo } from '#/components/Logo'
import { MedianGap, PumpPrice } from '#/components/PumpPrice'
import { Skeleton } from '#/components/ui/skeleton'
import { DayChart } from '#/components/charts/DayChart'
import { Strips } from '#/components/charts/Strips'
import { RoadCar } from '#/components/home/RoadCar'
import { formatPrice, formatWeekday } from '#/lib/format'
import { formatDistance } from '#/lib/geo'
import { getLocale } from '#/paraglide/runtime'
import { cents, fuelLabel, hourName, tankSaving } from '#/lib/i18n'
import { FUELS } from '#/lib/stations'
import { skyOfDay } from '#/lib/sun'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'

// One picture per visible release, keyed by its version in CHANGELOG.md.
// Use a `BeforeAfter` pair when a release changes something that existed and
// a single `Shot` when it adds something new. Keep each one small and static,
// and reuse the `m.*` labels the real UI shows. Tooling, docs and refactor
// releases get none. `previews.test.ts` checks every key is a real release.
export const previews: Record<string, ComponentType> = {
  '1.34.2': () => (
    <Figure>
      <BeforeAfter
        className="grid content-start gap-3 bg-card p-4"
        before={
          <OnYourPhone
            kept={{
              ...KEPT,
              ...PLACES,
              fills: IconGasStation,
              discounts: IconTag,
            }}
          />
        }
        after={
          <OnYourPhone
            kept={{
              ...KEPT,
              ...PLACES,
              commute: IconRoute,
              discounts: IconTag,
            }}
          />
        }
      />
    </Figure>
  ),
  '1.34.0': () => (
    <Figure>
      <BeforeAfter before={<SignShot />} after={<SignShot plain />} />
    </Figure>
  ),
  '1.33.0': () => (
    <Figure>
      <BeforeAfter before={<LiveSignShot />} after={<LiveSignShot live />} />
    </Figure>
  ),
  '1.32.0': () => (
    <Figure>
      <BeforeAfter before={<AdviceShot />} after={<AdviceShot tonight />} />
    </Figure>
  ),
  '1.31.0': () => (
    <Figure>
      <BeforeAfter before={<TrafficShot />} after={<TrafficShot varied />} />
    </Figure>
  ),
  '1.30.0': () => (
    <Figure>
      <BeforeAfter
        className="flex min-h-80 flex-col"
        before={<RoadShot vehicles="still" />}
        after={<RoadShot vehicles="above" />}
      />
    </Figure>
  ),
  '1.29.0': () => (
    <Figure>
      <BeforeAfter before={<VehicleHover glow />} after={<VehicleHover />} />
    </Figure>
  ),
  '1.28.0': () => (
    <Figure>
      <BeforeAfter
        className="flex min-h-80 flex-col"
        before={<RoadShot vehicles="still" />}
        after={<RoadShot vehicles="moving" />}
      />
    </Figure>
  ),
  '1.27.0': () => (
    <Figure>
      <BeforeAfter
        className="flex min-h-80 flex-col"
        before={<RoadShot />}
        after={<RoadShot vehicles="still" />}
      />
    </Figure>
  ),
  '1.26.0': () => (
    <Figure>
      <Shot className="flex flex-col sm:max-w-80">
        <RoadShot page="day" />
      </Shot>
    </Figure>
  ),
  '1.25.1': () => (
    <Figure>
      <BeforeAfter
        className="flex min-h-88 flex-col"
        before={<RoadShot page="over" />}
        after={<RoadShot />}
      />
    </Figure>
  ),
  '1.25.0': () => (
    <Figure>
      <BeforeAfter
        className="flex min-h-88 flex-col"
        before={<RoadShot page="under" />}
        after={<RoadShot page="over" />}
      />
    </Figure>
  ),
  '1.24.0': () => (
    <Figure>
      <BeforeAfter
        className="flex min-h-80 flex-col"
        before={<MapShot />}
        after={<RoadShot />}
      />
    </Figure>
  ),
  '1.23.0': () => (
    <Figure>
      <BeforeAfter
        className="flex min-h-80 flex-col"
        before={<MapShot />}
        after={<MapShot moved />}
      />
    </Figure>
  ),
  '1.22.0': () => (
    <Figure>
      <BeforeAfter
        className="flex min-h-80 flex-col"
        before={<RoadsideShot />}
        after={<MapShot />}
      />
    </Figure>
  ),
  '1.21.1': () => (
    <Figure>
      <BeforeAfter
        className="grid content-start gap-3 bg-card p-4"
        before={<OnYourPhone kept={{ ...KEPT, ...PLACES }} />}
        after={
          <OnYourPhone
            kept={{
              ...KEPT,
              ...PLACES,
              fills: IconGasStation,
              discounts: IconTag,
            }}
          />
        }
      />
    </Figure>
  ),
  '1.21.0': () => (
    <Figure>
      <BeforeAfter
        className="grid items-center p-3"
        before={<PriceSignShot />}
        after={<PriceSignShot updated />}
      />
    </Figure>
  ),
  '1.20.0': () => (
    <Figure>
      <HourlyShot sun />
    </Figure>
  ),
  '1.19.0': () => (
    <Figure>
      <HourlyShot />
    </Figure>
  ),
  '1.18.1': () => (
    <Figure>
      <BeforeAfter
        className="grid gap-3 bg-card p-4"
        before={<OnYourPhone kept={KEPT} />}
        after={<OnYourPhone kept={{ ...KEPT, ...PLACES }} />}
      />
    </Figure>
  ),
  '1.18.0': () => (
    <Figure>
      <Shot className="grid gap-1.5 bg-card p-4">
        <strong className="text-base">{m.privacy_web_title()}</strong>
        <span className="text-muted-foreground">{m.privacy_web_body()}</span>
      </Shot>
    </Figure>
  ),
  '1.17.1': () => (
    <Figure>
      <BeforeAfter
        before={<Town name="Ayer'S Cliff" />}
        after={<Town name="Ayer's Cliff" />}
      />
    </Figure>
  ),
  '1.17.0': () => (
    <Figure>
      <BeforeAfter
        className="flex min-h-80 flex-col"
        before={
          <div className="relative isolate flex flex-1 flex-col items-start justify-center gap-3 bg-black p-5 text-white">
            <img
              alt=""
              src={quebecRoad}
              loading="lazy"
              className="absolute inset-0 -z-10 size-full object-cover opacity-40 grayscale"
            />
            {m.landing_region()}
            <strong className="text-3xl leading-none tracking-tighter">
              {m.landing_title()}
            </strong>
            <Chip className="rounded-none bg-white text-black">
              {m.landing_find()}
            </Chip>
          </div>
        }
        after={<RoadsideShot />}
      />
    </Figure>
  ),
  '1.16.0': () => (
    <Figure>
      <Shot className="divide-y">
        <div className="flex items-center gap-2 p-4">
          <Logo />
          <strong>{m.support_title()}</strong>
        </div>
        <div className="grid gap-2 p-4 text-muted-foreground">
          <span>{m.support_favorites_title()}</span>
          <span>{m.support_widgets_title()}</span>
          <span>{m.support_stop_title()}</span>
        </div>
        <div className="p-4 font-medium">{m.privacy_title()}</div>
      </Shot>
    </Figure>
  ),
  '1.14.0': () => (
    <Figure>
      <BeforeAfter
        before={
          <div className="grid gap-3 p-3">
            <Skeleton className="h-8" />
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
            <Skeleton className="h-12" />
          </div>
        }
        after={
          <>
            <div className="flex justify-around border-b px-2 text-muted-foreground">
              <strong className="border-b-2 border-foreground py-2 text-foreground">
                {m.tab_stations()}
              </strong>
              <span className="py-2">{m.tab_trip()}</span>
              <span className="py-2">{m.tab_regions()}</span>
            </div>
            <div className="grid gap-2 border-b p-3">
              <div className="truncate border p-2 text-muted-foreground">
                {m.search_placeholder()}
              </div>
              <div className="flex gap-2">
                <Chip>{m.sort_price()}</Chip>
                <Chip>{m.sort_distance()}</Chip>
                <Chip className="ml-auto">{m.all_regions()}</Chip>
              </div>
            </div>
            {[0, 1].map((i) => (
              <div
                key={i}
                className="flex items-center gap-3 border-b p-3 last:border-0"
              >
                <Skeleton className="h-8 w-1" />
                <div className="grid flex-1 gap-1.5">
                  <Skeleton className="h-3 w-2/5" />
                  <Skeleton className="h-2.5 w-3/5" />
                </div>
                <Skeleton className="h-5 w-12" />
              </div>
            ))}
          </>
        }
      />
    </Figure>
  ),
  '1.13.0': () => (
    <Figure>
      <BeforeAfter
        className="flex flex-col gap-3 p-4"
        before={
          <>
            <strong>{m.history_trend()}</strong>
            <svg viewBox="0 0 200 82" className="w-full" aria-hidden>
              {DAILY_RANGES.map(([high, low], i) => (
                <rect
                  key={i}
                  x={i * 17}
                  y={high + 6}
                  width={12}
                  height={low - high}
                  className={
                    high < 16
                      ? 'fill-tier-4'
                      : low > 50
                        ? 'fill-tier-0'
                        : 'fill-tier-2'
                  }
                />
              ))}
              <path
                d="M0 34H200"
                className="stroke-muted-foreground"
                strokeDasharray="4 3"
              />
            </svg>
            <span className="text-muted-foreground">
              {m.history_region_median({ region: 'Laval' })}
            </span>
          </>
        }
        after={
          <>
            <div className="flex flex-wrap gap-x-3 text-muted-foreground">
              <span>{m.history_price()}</span>
              <strong className="border-b-2 border-foreground text-foreground">
                {m.history_gap()}
              </strong>
              <span>{m.history_distribution()}</span>
              <span>{m.history_data()}</span>
            </div>
            <svg viewBox="0 0 200 82" className="w-full" aria-hidden>
              {[-7, -16, -24, -29, -36, 24, 17, 9, 4, -12, -17, -24].map(
                (gap, i) => (
                  <rect
                    key={i}
                    x={i * 17}
                    y={36 - Math.max(0, gap)}
                    width={12}
                    height={Math.abs(gap)}
                    className={gap < 0 ? 'fill-tier-0' : 'fill-tier-4'}
                  />
                ),
              )}
              <path d="M0 36H200" className="stroke-foreground" />
            </svg>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-muted-foreground">{m.history_below()}</span>
              <strong>8 / 12</strong>
            </div>
          </>
        }
      />
    </Figure>
  ),
  '1.12.0': () => (
    <Figure>
      <BeforeAfter
        className="flex flex-col p-4"
        before={
          <>
            <NowPrice />
            <div className="flex h-16 items-end gap-0.5 border-b">
              {[8, 24, 34, 60, 72, 100, 34, 42, 16, 26, 26, 0, 16, 0, 14].map(
                (height, i) => (
                  <span
                    key={i}
                    className={cn(
                      'flex-1',
                      i < 4 ? 'bg-tier-0' : i < 8 ? 'bg-tier-2' : 'bg-tier-4',
                    )}
                    style={{ height: `${height}%` }}
                  />
                ),
              )}
            </div>
          </>
        }
        after={
          <>
            <NowPrice />
            <div className="flex h-8 gap-0.5">
              <span className="flex-[3] bg-tier-0" />
              <span className="flex-[4] bg-tier-2" />
              <span className="flex-[3] bg-tier-4" />
            </div>
            <div className="mt-2 flex justify-between">
              <span>
                {m.history_lowest()}{' '}
                <strong>{formatPrice(141.9, getLocale())}</strong>
              </span>
              <span>
                {m.history_highest()}{' '}
                <strong>{formatPrice(166.9, getLocale())}</strong>
              </span>
            </div>
          </>
        }
      />
    </Figure>
  ),
  '1.11.0': () => (
    <Figure>
      <BeforeAfter
        className="flex flex-col p-4"
        before={
          <>
            <Readings title="Laval" />
            <svg viewBox="0 0 200 84" className="mt-auto w-full" aria-hidden>
              <path
                d="M2 34 L30 34 L58 34 L86 28 L114 28 L142 34 L170 40 L198 44"
                fill="none"
                strokeWidth="2"
                className="stroke-foreground"
              />
              <path
                d="M2 70 L30 67 L58 70 L86 67 L114 70 L142 76 L170 80 L198 80"
                fill="none"
                strokeWidth="2"
                className="stroke-user"
              />
            </svg>
          </>
        }
        after={
          <>
            <div className="flex items-end justify-between gap-3">
              <div>
                <strong>Laval</strong>
                <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold">
                  <span className="size-2.5 bg-tier-0" />
                  {m.history_level_low()}
                </p>
              </div>
              <PumpPrice price={152.9} unit className="text-4xl" />
            </div>
            <svg viewBox="0 0 200 64" className="mt-4 w-full" aria-hidden>
              {DAILY_RANGES.map(([high, low], i) => (
                <g key={i}>
                  {[
                    { from: 0, to: 18, fill: 'fill-tier-4' },
                    { from: 18, to: 44, fill: 'fill-tier-2' },
                    { from: 44, to: 64, fill: 'fill-tier-0' },
                  ].map(({ from, to, fill }) => (
                    <rect
                      key={fill}
                      x={i * 17}
                      y={Math.max(high, from)}
                      width={12}
                      height={Math.max(
                        0,
                        Math.min(low, to) - Math.max(high, from),
                      )}
                      className={fill}
                    />
                  ))}
                </g>
              ))}
            </svg>
          </>
        }
      />
    </Figure>
  ),
  '1.10.0': () => (
    <Figure>
      <Shot className="relative isolate bg-black px-6 py-10 text-white">
        <img
          alt=""
          src={quebecRoad}
          loading="lazy"
          className="absolute inset-0 -z-10 size-full object-cover opacity-40 grayscale"
        />
        <div className="font-mono text-xs">{m.landing_region()}</div>
        <strong className="my-3 block text-3xl tracking-tighter">
          {m.landing_title()}
        </strong>
        <Chip className="bg-white text-black">{m.landing_find()}</Chip>
      </Shot>
    </Figure>
  ),
  '1.9.0': () => (
    <Figure>
      <BeforeAfter
        className="p-3"
        before={
          <>
            <Readings title={m.history_trend()} />
            <svg viewBox="0 0 200 64" className="mt-2 w-full" aria-hidden>
              <path
                d="M2 20 L67 12 L132 18 L198 8"
                fill="none"
                strokeWidth="2"
                className="stroke-foreground"
              />
              <path
                d="M2 50 L67 46 L132 56 L198 48"
                fill="none"
                strokeWidth="2"
                className="stroke-user"
              />
            </svg>
          </>
        }
        after={
          <>
            <strong>{m.history_steps()}</strong>
            <svg viewBox="0 0 200 64" className="mt-2 w-full" aria-hidden>
              <path
                d="M2 20 H14 V28 H26 V40 H36 V50 H52 V12 H66 V18 H78 V34 H90 V46 H108 V18 H120 V30 H134 V44 H142 V56 H158 V8 H172 V22 H184 V36 H198"
                fill="none"
                strokeWidth="2"
                className="stroke-foreground"
              />
            </svg>
          </>
        }
      />
    </Figure>
  ),
  '1.8.0': () => (
    <Figure>
      <BeforeAfter
        className="p-3"
        before={
          <>
            <strong>{m.history_region_median({ region: 'Laval' })}</strong>
            <svg viewBox="0 0 200 64" className="mt-2 w-full" aria-hidden>
              <path
                d="M2 14 L16 50 L30 14 L44 47 L58 14 L72 50 L86 8 L100 47 L114 8 L128 50 L142 14 L156 56 L170 20 L184 60 L198 24"
                fill="none"
                strokeWidth="2"
                className="stroke-user"
              />
            </svg>
          </>
        }
        after={
          <>
            <Readings title="Laval" />
            <svg viewBox="0 0 200 64" className="mt-2 w-full" aria-hidden>
              <path
                d="M2 14 L30 14 L58 14 L86 8 L114 8 L142 14 L170 20 L198 24 L198 60 L170 60 L142 56 L114 50 L86 47 L58 50 L30 47 L2 50 Z"
                className="fill-user/10"
              />
              <path
                d="M2 14 L30 14 L58 14 L86 8 L114 8 L142 14 L170 20 L198 24"
                fill="none"
                strokeWidth="2"
                className="stroke-foreground"
              />
              <path
                d="M2 50 L30 47 L58 50 L86 47 L114 50 L142 56 L170 60 L198 60"
                fill="none"
                strokeWidth="2"
                className="stroke-user"
              />
            </svg>
          </>
        }
      />
    </Figure>
  ),
  '1.7.0': () => (
    <Figure>
      <BeforeAfter
        className="p-3"
        before={
          <>
            <strong>
              {m.history_this_station()} ·{' '}
              {m.history_region_median({ region: 'Laval' })}
            </strong>
            <svg viewBox="0 0 200 48" className="mt-2 w-full" aria-hidden>
              <path
                d="M1 12 L19 32 L37 10 L55 38 L73 16 L91 31 L109 5 L127 29 L145 10 L163 26 L181 7 L199 31"
                fill="none"
                strokeDasharray="3 3"
                className="stroke-muted-foreground"
              />
              <path
                d="M1 30 H36 V35 H72 V27 H108 V19 H144 V35 H180 V24 H199"
                fill="none"
                className="stroke-user"
              />
            </svg>
          </>
        }
        after={
          <>
            <strong>{m.history_gap_title({ region: 'Laval' })}</strong>
            <svg viewBox="0 0 200 48" className="mt-2 w-full" aria-hidden>
              <path d="M0 10 H200" className="stroke-muted-foreground" />
              {[16, 5, 20, 0, 9, 0, 23, 2, 25, 11, 30, 4].map((depth, i) => (
                <rect
                  key={i}
                  x={i * 17}
                  y={10}
                  width={10}
                  height={depth}
                  className="fill-cheap"
                />
              ))}
            </svg>
          </>
        }
      />
    </Figure>
  ),
  '1.6.0': () => (
    <Figure>
      <Shot className="p-4">
        <div className="flex justify-between font-medium">
          <span>{m.history_region_median({ region: 'Sherbrooke' })}</span>
          <span>¢/L</span>
        </div>
        <svg
          aria-hidden="true"
          viewBox="0 0 400 80"
          preserveAspectRatio="none"
          className="my-2 h-20 w-full"
        >
          <path
            d="M1 24 L80 18 L165 26 L240 13 L320 24 L399 20 L399 60 L320 64 L240 48 L165 70 L80 58 L1 65 Z"
            className="fill-user/15"
          />
          <path
            d="M1 39 L80 38 L165 43 L240 32 L320 37 L399 33"
            fill="none"
            strokeDasharray="5 4"
            className="stroke-muted-foreground"
          />
          <path
            d="M1 49 L80 41 L165 52 L240 30 L320 45 L399 42"
            fill="none"
            strokeWidth="2.5"
            className="stroke-user"
          />
        </svg>
        <div className="flex justify-between border-t pt-2">
          <span>
            {m.history_low_median()} · {formatPrice(155.9, getLocale())}
          </span>
          <span>
            {m.history_high_median()} · {formatPrice(161.9, getLocale())}
          </span>
        </div>
      </Shot>
    </Figure>
  ),
  '1.5.1': () => (
    <Figure>
      <BeforeAfter
        className="grid gap-2 p-4 tabular-nums"
        before={
          <>
            <strong>{m.drive_fill()}</strong>
            <span>
              {formatDistance(1, getLocale())} · {formatPrice(170, getLocale())}{' '}
              ¢/L
            </span>
          </>
        }
        after={
          <>
            <strong>{m.drive_go()}</strong>
            <span>
              {formatDistance(9, getLocale())} · {formatPrice(168, getLocale())}{' '}
              ¢/L
            </span>
          </>
        }
      />
    </Figure>
  ),
  '1.5.0': () => (
    <Figure>
      <BeforeAfter
        className="flex items-center gap-2 p-4 text-xl font-semibold tracking-tight"
        before="Plein"
        after={
          <>
            <Logo />
            {m.app_name()}
          </>
        }
      />
    </Figure>
  ),
  '1.4.0': () => (
    <Figure>
      <BeforeAfter
        className="flex items-center justify-between gap-3 p-4 tabular-nums"
        before={
          <>
            <span className="text-3xl font-semibold tracking-tight text-tier-0">
              {formatPrice(149.9, getLocale())}{' '}
              <span className="text-xs font-normal text-muted-foreground">
                ¢/L
              </span>
            </span>
            <span className="text-xl font-semibold">
              {formatDistance(2.4, getLocale())}
            </span>
          </>
        }
        after={
          <>
            <span className="grid gap-1">
              <PumpPrice price={149.9} unit className="text-[2.625rem]" />
              <MedianGap price={149.9} median={153.9} />
            </span>
            <span className="text-xl font-semibold">
              {formatDistance(2.4, getLocale())}
            </span>
          </>
        }
      />
    </Figure>
  ),
  '1.3.0': () => (
    <Figure>
      <BeforeAfter
        className="flex flex-col p-3 gap-3"
        before={
          <>
            <span className="text-base font-semibold tracking-tight">
              {m.drive_go()}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <div className="grid gap-1 border p-2">
                <span>{m.drive_next()}</span>
                <strong className="text-xl">
                  {formatPrice(157.9, getLocale())}
                </strong>
                {formatDistance(1, getLocale())}
              </div>
              <div className="grid gap-1 bg-primary p-2 text-primary-foreground">
                <span>{m.drive_best()}</span>
                <strong className="text-xl">
                  {formatPrice(149.9, getLocale())}
                </strong>
                {formatDistance(7, getLocale())}
              </div>
            </div>
          </>
        }
        after={
          <>
            <span className="text-base font-semibold tracking-tight">
              {m.drive_go()}
            </span>
            <div className="flex items-baseline justify-between border-y py-2 text-2xl font-semibold tracking-tight tabular-nums">
              {formatDistance(7, getLocale())}
              <span className="text-3xl text-tier-0">
                {formatPrice(149.9, getLocale())}{' '}
                <span className="text-xs font-normal text-muted-foreground">
                  ¢/L
                </span>
              </span>
            </div>
            <span className="bg-primary p-2 text-center font-medium text-primary-foreground">
              {m.directions()}
            </span>
          </>
        }
      />
    </Figure>
  ),
  '1.2.0': () => (
    <Figure>
      <Shot>
        <div className="flex items-center gap-2 border-b px-3 py-2">
          <Mark />
          <span className="flex-1 font-medium">Sherbrooke</span>
          <span className="text-muted-foreground">×</span>
        </div>
        <p className="px-3 pt-3 font-semibold">
          {m.city_title({ city: 'Sherbrooke' })}
        </p>
        <ul className="grid gap-2 p-3">
          {['Rue King Ouest', 'Boulevard de Portland', 'Rue Belvédère Sud'].map(
            (street) => (
              <li key={street} className="flex items-center gap-2">
                <span className="h-4 w-1 rounded-sm bg-tier-0" />
                <span className="flex-1 truncate">{street}</span>
                <span className="h-2 w-8 rounded-sm bg-muted" />
              </li>
            ),
          )}
        </ul>
      </Shot>
    </Figure>
  ),
  '1.1.0': () => (
    <Figure>
      <BeforeAfter
        before={<Address path="/history" />}
        after={<Address path="/en/history" />}
      />
    </Figure>
  ),
  '1.0.1': () => (
    <Figure>
      <BeforeAfter
        before={<Fuels selected="bg-background" />}
        after={<Fuels selected="bg-foreground text-background" />}
      />
    </Figure>
  ),
  '1.0.0': () => (
    <Figure>
      <BeforeAfter
        className="flex flex-col"
        before={
          <>
            <div className="flex items-center gap-2 border-b px-3 py-2">
              <Mark />
              <span className="font-semibold">{m.app_name()}</span>
              <span className="text-muted-foreground">/</span>
              <span className="truncate font-medium">{m.history_title()}</span>
              <span className="ml-auto text-muted-foreground">←</span>
            </div>
            <Page />
          </>
        }
        after={
          <>
            <Header>
              <span className="flex shrink-0 items-center gap-1.5 font-semibold">
                <Mark />
                {m.app_name()}
              </span>
              <span className="min-w-0 flex-1 truncate text-muted-foreground">
                {m.price_history()} · {m.nav_changelog()}
              </span>
              <Chip>Français</Chip>
            </Header>
            <Page />
            <Footer>
              <span className="min-w-0 flex-1 truncate">
                {m.footer_rights({ year: 2026, name: m.app_name() })}
              </span>
              <span className="font-mono">
                {m.app_version({ version: '1.0.0' })}
              </span>
            </Footer>
          </>
        }
      />
    </Figure>
  ),
}

const KEPT = { favorites: IconHeart, areas: IconMapPin, settings: IconSettings }
const PLACES = { recents: IconHistory, home: IconHome, work: IconBriefcase }

/** What the privacy page says the iPhone app keeps, one icon each. */
function OnYourPhone({
  kept,
}: {
  kept: Record<string, ComponentType<{ className?: string }>>
}) {
  return (
    <>
      <strong className="text-base">{m.privacy_device_title()}</strong>
      <div className="flex flex-wrap gap-2">
        {Object.entries(kept).map(([name, Icon]) => (
          <span
            key={name}
            className="grid size-8 place-items-center rounded-lg bg-muted"
          >
            <Icon className="size-4" />
          </span>
        ))}
      </div>
    </>
  )
}

// The front page's town button.
function Town({ name }: { name: string }) {
  return (
    <div className="grid place-items-center p-6">
      <span className="flex items-center gap-2 rounded-full bg-card px-4 py-2.5 text-base font-semibold shadow-card">
        <IconMapPinFilled className="size-5" />
        {name}
        <IconChevronDown className="size-4" />
      </span>
    </div>
  )
}

/** The roadside sign with the same prices and fuel selected. */
// The front page as it was: the sign by the road.
function RoadsideShot() {
  return (
    <div
      className="relative isolate flex flex-1 flex-col justify-between gap-5 px-5 pt-5"
      style={{
        background: 'linear-gradient(var(--sky-low-top), var(--sky-low-end))',
      }}
    >
      <span className="absolute top-4 right-5 -z-10 size-9 rounded-full bg-primary" />
      <svg
        viewBox="0 0 200 60"
        preserveAspectRatio="none"
        className="absolute inset-x-0 bottom-0 -z-10 h-28 w-full"
        aria-hidden
      >
        <path d="M0 22C60-6 120 34 200 8v52H0Z" fill="var(--hill-low-far)" />
        <path d="M0 48c50-22 130 6 200-10v22H0Z" fill="var(--hill-low-near)" />
      </svg>
      <strong className="max-w-40 text-2xl leading-none tracking-tight">
        {m.today_low()}
      </strong>
      <div>
        <div className="grid rounded-2xl bg-card p-1.5 shadow-float">
          {[151.9, 176.9, 209.9].map((price, i) => (
            <span
              key={price}
              className={cn(
                'flex items-center justify-between rounded-xl px-3 py-1.5 text-[13px] font-semibold',
                i === 0 && 'bg-primary text-primary-foreground',
              )}
            >
              {fuelLabel(FUELS[i])}
              <PumpPrice price={price} className="text-2xl" />
            </span>
          ))}
        </div>
        <div className="mx-auto flex h-10 w-1/2 justify-between *:w-1.5 *:bg-foreground dark:*:bg-segment">
          <span />
          <span />
        </div>
      </div>
    </div>
  )
}

// Land, water, roads and where they are.
function MapGround() {
  return (
    <>
      <path d="M0 0h200v200H0Z" fill="var(--map-land)" />
      <path d="M18 128l38-14 22 30-34 22Z" fill="var(--map-park)" />
      <path
        d="M210 70C166 96 176 132 150 156S128 190 132 210"
        stroke="var(--map-water)"
        strokeWidth="20"
      />
      <path
        d="M-5 186 120 92M-5 148 92 78M30 210 146 118M20 96l84 92M58 82l74 84M92 74l58 62"
        stroke="var(--map-road)"
        strokeWidth="2.5"
      />
      <path
        d="M-5 112c60 4 62 60 112 62s60 2 98 24"
        stroke="var(--map-highway)"
        strokeWidth="4"
      />
      <circle
        cx="86"
        cy="150"
        r="5"
        fill="var(--user)"
        stroke="white"
        strokeWidth="2"
      />
    </>
  )
}

function VehicleHover({ glow = false }: { glow?: boolean }) {
  return (
    <div className="relative h-26 bg-(--road)">
      <div className="absolute inset-x-0 inset-y-3.5 border-y-2 border-(--road-line)" />
      <div className="absolute inset-x-0 top-1/2 border-t-3 border-dashed border-primary" />
      <RoadVehicle
        model="supercar"
        tier={0}
        className={cn(
          'bottom-1/2 left-1/2 w-24 -translate-x-1/2',
          glow && 'drop-shadow-[0_0_4px_white]',
        )}
      />
      <IconHandFinger
        aria-hidden
        className="absolute top-1/2 left-1/2 ml-6 size-6 fill-white text-black"
      />
    </div>
  )
}

// The week's prices on a road, between the answer and the map.
const ROAD_DAYS = [
  { price: 157.9, left: 8, top: 16, tier: 3, model: 'coupe' },
  { price: 159.9, left: 30, top: 8, tier: 4, model: 'formula' },
  { price: 153.9, left: 52, top: 34, tier: 1, model: 'pickup' },
  { price: 151.9, left: 74, top: 46, tier: 0, model: 'supercar' },
] as const

const LANES = [
  [
    { model: 'truck', paint: 'blue', before: 'silver' },
    { model: 'hatchback', paint: 'lilac', before: 'black' },
    { model: 'camper', paint: 'aqua', before: 'white' },
  ],
  [
    { model: 'sport', paint: 'blue', before: 'white' },
    { model: 'pickup', paint: 'orange', before: 'graphite' },
    { model: 'convertible', paint: 'yellow', before: 'silver' },
  ],
] as const

function TrafficShot({ varied = false }: { varied?: boolean }) {
  return (
    <div className="grid gap-0.5 overflow-hidden bg-(--road) bg-[repeating-linear-gradient(90deg,var(--primary)_0_22px,transparent_22px_40px)] bg-size-[100%_2px] bg-center bg-no-repeat py-3">
      {LANES.map((lane) => (
        <div
          key={lane[0].model}
          className="flex items-center justify-around border-b-2 border-(--road-line) py-2 first:rotate-180"
        >
          {lane.map(({ model, paint, before }) => (
            <RoadCar
              key={model}
              model={varied ? model : 'sedan'}
              paint={varied ? paint : before}
              className="h-7"
            />
          ))}
        </div>
      ))}
    </div>
  )
}

/** Cars from above, each on the right of the road's middle. */
const TRAFFIC = [
  { paint: 'white', left: 19, top: 16, turn: -9 },
  { paint: 'black', left: 45, top: 35, turn: 27 },
  { paint: 'graphite', left: 60, top: 28, turn: 185 },
  { paint: 'grey', left: 86, top: 51, turn: 0 },
] as const

/** Today's sign on the road, with and without its small print. */
function SignShot({ plain = false }: { plain?: boolean }) {
  return (
    <div
      className="grid h-full place-items-center p-5"
      style={{
        background: 'linear-gradient(var(--sky-low-top), var(--sky-low-end))',
      }}
    >
      <div className="grid justify-items-center gap-1 rounded-xl border-2 border-primary-foreground bg-primary px-3 py-2 text-primary-foreground">
        <span className="text-center leading-none font-semibold">
          {`${m.history_today()},`}
          {plain ? ' ' : <br />}
          {hourName(10)}
        </span>
        <PumpPrice price={143.9} unit className="text-4xl" />
        {!plain && (
          <span className="text-center text-[11px] leading-tight font-medium">
            <span className="block">{m.sign_typical()}</span>
            <span className="block">
              {m.sign_lowest({ price: formatPrice(143.9, getLocale()) })}
            </span>
          </span>
        )}
      </div>
    </div>
  )
}

/** Two stations of a town cut their price since the hourly check. */
function LiveSignShot({ live = false }: { live?: boolean }) {
  const stations = { a: 143.9, b: 143.9, c: 145.9 }
  return (
    <div
      className="grid h-full justify-items-center gap-5 p-5"
      style={{
        background: 'linear-gradient(var(--sky-low-top), var(--sky-low-end))',
      }}
    >
      <div className="grid justify-items-center gap-1 rounded-xl border-2 border-primary-foreground bg-primary px-3 py-2 text-primary-foreground">
        <span className="leading-none font-semibold">
          {`${m.history_today()}, ${hourName(9)}`}
        </span>
        <PumpPrice price={live ? 143.9 : 145.9} unit className="text-4xl" />
        <span className="text-[11px] leading-tight font-medium">
          {m.sign_typical()}
        </span>
      </div>
      <div className="flex gap-2">
        {Object.entries(stations).map(([id, price]) => (
          <span
            key={id}
            className="rounded-lg border bg-card px-2 py-1 text-card-foreground"
          >
            <PumpPrice price={price} className="text-base" />
          </span>
        ))}
      </div>
    </div>
  )
}

/** A morning in a town where gas gets cheaper every evening. */
function AdviceShot({ tonight = false }: { tonight?: boolean }) {
  const wait = { hour: hourName(17), amount: cents(12), tank: tankSaving(12) }
  return (
    <div
      className="grid h-full content-between justify-items-start gap-4 p-5"
      style={{
        background:
          'linear-gradient(var(--sky-usual-top), var(--sky-usual-end))',
      }}
    >
      <div className="grid gap-2">
        <strong className="text-2xl leading-none tracking-tight">
          {m.today_usual()}
        </strong>
        <span className="text-sm leading-snug text-pretty">
          {tonight ? m.today_wait_tonight(wait) : m.today_whenever()}
        </span>
      </div>
      <div className="grid justify-items-center gap-1 rounded-xl border-2 border-primary-foreground bg-primary px-3 py-2 text-primary-foreground">
        <span className="leading-none font-semibold">
          {m.history_today()}
          {tonight && `, ${hourName(9)}`}
        </span>
        <PumpPrice price={155.9} unit className="text-4xl" />
        {tonight && (
          <span className="text-center text-[11px] leading-tight font-medium">
            <span className="block">{m.sign_typical()}</span>
            <span className="block">
              {m.sign_lowest({ price: formatPrice(143.9, getLocale()) })}
            </span>
          </span>
        )}
      </div>
    </div>
  )
}

function RoadShot({
  page,
  vehicles,
}: {
  page?: 'under' | 'over' | 'day'
  vehicles?: 'still' | 'moving' | 'above'
}) {
  const road = 'M-10 16H18C42 16 42 8 66 8S90 34 114 34 138 46 162 46H230'
  return (
    <div className="relative isolate flex flex-1 flex-col bg-(--map-land)">
      <div
        className="px-5 pt-5 pb-9"
        style={{
          background: 'linear-gradient(var(--sky-low-top), var(--sky-low-end))',
        }}
      >
        <strong className="block max-w-40 text-2xl leading-none tracking-tight">
          {m.today_low()}
        </strong>
        <PumpPrice
          price={151.9}
          unit
          className="mt-3 rounded-xl border-2 border-primary-foreground bg-primary px-2.5 py-1.5 text-3xl text-primary-foreground"
        />
      </div>
      <svg
        viewBox="0 0 200 200"
        preserveAspectRatio="xMidYMax slice"
        className={cn(
          'absolute inset-x-0 -z-10 w-full',
          page === 'under' ? 'bottom-18 h-32' : 'bottom-0 h-48',
          page === 'day' && 'h-72',
        )}
        fill="none"
        aria-hidden
      >
        <MapGround />
      </svg>
      <div className="relative h-14">
        <svg
          viewBox="0 0 220 56"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
          fill="none"
          aria-hidden
        >
          <path d={`${road}V-1H-10Z`} fill="var(--sky-low-end)" />
          <g strokeWidth="20" stroke="var(--road)">
            <path d={road} vectorEffect="non-scaling-stroke" />
          </g>
          <g strokeWidth="1.5" stroke="var(--primary)" strokeDasharray="8 7">
            <path
              d={road}
              vectorEffect="non-scaling-stroke"
              strokeDashoffset={vehicles === 'moving' ? 7 : 0}
            />
          </g>
        </svg>
        {vehicles === 'above' &&
          TRAFFIC.map(({ paint, left, top, turn }) => (
            <RoadCar
              key={paint}
              paint={paint}
              className="absolute w-5 -translate-1/2"
              style={{
                left: `${left}%`,
                top: `${(top / 56) * 100}%`,
                rotate: `${turn}deg`,
              }}
            />
          ))}
        {ROAD_DAYS.map(({ price, left, top, tier, model }) => (
          <span
            key={price}
            className="absolute"
            style={{ left: `${left}%`, top: `${(top / 56) * 100}%` }}
          >
            {vehicles === 'moving' && (
              <svg
                aria-hidden
                viewBox="0 0 18 9"
                className="absolute right-4 bottom-px w-4 stroke-white/85"
                strokeWidth="1.5"
                strokeLinecap="round"
              >
                <path d="M1 2h14M6 7h11" />
              </svg>
            )}
            {vehicles === 'still' || vehicles === 'moving' ? (
              <RoadVehicle
                model={model}
                tier={tier}
                className="bottom-0 w-10 -translate-x-1/2"
              />
            ) : (
              <span
                className={cn(
                  'absolute size-3 -translate-1/2 rounded-full border-2',
                  page === 'day' && tier === 4
                    ? 'border-white'
                    : 'border-(--road)',
                  vehicles === 'above' &&
                    '-top-2.5 size-2.5 border-(--sky-low-end)',
                )}
                style={{ background: `var(--tier-${tier})` }}
              />
            )}
            <PumpPrice
              price={price}
              className={cn(
                'absolute bottom-4 -translate-x-1/2 text-sm',
                vehicles && 'bottom-5',
              )}
            />
          </span>
        ))}
      </div>
      {page !== 'day' && (
        <PumpPrice
          price={146.9}
          className={cn(
            'absolute right-12 rounded-lg border-2 border-primary-foreground bg-primary px-2 py-1 text-xl text-primary-foreground',
            page === 'under' ? 'bottom-19' : page ? 'bottom-15' : 'bottom-9',
          )}
        />
      )}
      {page === 'day' && (
        <div className="mx-3 my-5 grid gap-3 rounded-2xl bg-popover p-3 shadow-float ring-1 ring-foreground/8">
          <div className="flex items-start justify-between gap-2">
            <span className="text-muted-foreground">
              <strong className="block text-sm text-foreground first-letter:uppercase">
                {formatWeekday(5, getLocale())}
              </strong>
              {m.day_more({ amount: cents(8) })}
            </span>
            <PumpPrice price={159.9} className="text-2xl" />
          </div>
          <DayChart
            hours={Array.from({ length: 24 }, (_, hour) =>
              hour < 17 ? 159.9 : hour < 21 ? 157.9 : 154.9,
            )}
            label={formatWeekday(5, getLocale())}
          />
        </div>
      )}
      {(page === 'under' || page === 'over') && (
        <div
          className={cn(
            'absolute inset-x-0 bottom-0 px-3',
            page === 'under' && 'h-18 bg-background pt-3',
          )}
        >
          <div className="h-full rounded-t-2xl bg-card px-3.5 pt-3 pb-2 font-semibold shadow-card">
            {m.near_here()}
          </div>
        </div>
      )}
    </div>
  )
}

// The same page over a map of the cheapest stations, then moved to see others.
function MapShot({ moved = false }: { moved?: boolean }) {
  const fade = 'linear-gradient(transparent 38%, black 62%)'
  return (
    <div
      className="relative isolate flex flex-1 flex-col gap-4 px-5 pt-5"
      style={{
        background: 'linear-gradient(var(--sky-low-top), var(--sky-low-end))',
      }}
    >
      <svg
        viewBox={moved ? '40 40 160 160' : '0 0 200 200'}
        preserveAspectRatio="xMidYMax slice"
        className="absolute inset-0 -z-10 size-full"
        style={{ maskImage: fade }}
        fill="none"
        aria-hidden
      >
        <MapGround />
      </svg>
      <strong className="max-w-40 text-2xl leading-none tracking-tight">
        {m.today_low()}
      </strong>
      <div className="dark grid grid-cols-3 gap-0.5 rounded-xl bg-card p-1 text-card-foreground shadow-float">
        {[151.9, 176.9, 209.9].map((price, i) => (
          <span
            key={price}
            className={cn(
              'grid gap-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold',
              i === 0 && 'bg-primary text-primary-foreground',
            )}
          >
            {fuelLabel(FUELS[i])}
            <PumpPrice price={price} className="text-xl" />
          </span>
        ))}
      </div>
      {!moved && (
        <PumpPrice
          price={148.9}
          className="absolute bottom-24 left-6 rounded-md bg-tier-0 px-1.5 py-1 text-sm text-(--map-halo)"
        />
      )}
      <PumpPrice
        price={146.9}
        className={cn(
          'absolute rounded-lg border-2 border-primary-foreground bg-primary px-2 py-1 text-xl text-primary-foreground',
          moved ? 'right-24 bottom-16' : 'right-12 bottom-9',
        )}
      />
      {moved && (
        <>
          <PumpPrice
            price={151.9}
            className="absolute bottom-7 left-5 rounded-md bg-card px-1.5 py-1 text-sm shadow-card"
          />
          <PumpPrice
            price={152.4}
            className="absolute right-6 bottom-28 rounded-md bg-card px-1.5 py-1 text-sm shadow-card"
          />
          <span className="absolute right-3 bottom-3 flex h-8 items-center gap-1.5 rounded-full bg-card px-3 font-semibold shadow-float">
            <IconCurrentLocation aria-hidden className="size-4" />
            {m.recenter()}
          </span>
        </>
      )}
    </div>
  )
}

function PriceSignShot({ updated = false }: { updated?: boolean }) {
  return (
    <div
      className={cn(
        'grid gap-1 rounded-xl bg-card p-1.5 text-card-foreground shadow-card',
        updated && 'dark',
      )}
    >
      {[151.9, 176.9, 209.9].map((price, i) => {
        const selected = i === 0
        const Icon = selected ? IconCircleCheckFilled : IconCircle
        return (
          <span
            key={price}
            className={cn(
              'flex items-center gap-2 px-2 py-1.5 text-[13px] font-semibold',
              updated ? 'rounded-md' : 'rounded-2xl',
              selected && 'bg-primary text-primary-foreground',
            )}
          >
            {updated && <Icon aria-hidden className="size-4" />}
            {fuelLabel(FUELS[i])}
            <PumpPrice
              price={price}
              unit={updated}
              className="ml-auto text-3xl"
            />
          </span>
        )
      })}
    </div>
  )
}

// The latest price, marked near the dear end of whatever is under it.
function NowPrice() {
  return (
    <strong className="mr-[4%] border-r-2 border-foreground pr-2 pb-1.5 text-right">
      {m.history_now_price({ price: formatPrice(166.9, getLocale()) })}
    </strong>
  )
}

// The old trend's heading, with a key to its morning and evening lines.
function Readings({ title }: { title: string }) {
  return (
    <div className="flex gap-4">
      <strong>{title}</strong>
      <span className="ml-auto flex items-center gap-1.5">
        <span className="h-0.5 w-3 bg-foreground" />
        {m.history_reading_day()}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="h-0.5 w-3 bg-user" />
        {m.history_reading_evening()}
      </span>
    </div>
  )
}

/** A day at three stations: each price and how many hours it lasted. */
const HOURLY: ReadonlyArray<
  [name: string, ...Array<[price: number, hours: number]>]
> = [
  ['Shell', [155.9, 7], [146.9, 6], [139.9, 11]],
  ['Esso', [159.9, 9], [148.9, 5], [142.9, 10]],
  ['Ultramar', [158.9, 11], [144.9, 13]],
]

/** A town's strips from midnight to midnight, on the day of the release. */
function HourlyShot({ sun }: { sun?: boolean }) {
  const noon = Date.UTC(2026, 11, 24, 17) / 1000
  const place = { lat: 45.56, lng: -73.89 }
  const sky = sun ? skyOfDay(noon, place) : null
  return (
    <Shot className="grid gap-3 bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <strong className="text-base">{m.strips_title()}</strong>
        <Chip>{m.strips_hours({ hours: 24 })}</Chip>
      </div>
      <Strips
        label={m.strips_title()}
        names="5.5rem"
        rest={m.strips_now()}
        sun={
          sky
            ? {
                name: <strong className="text-sm">{m.strips_sun()}</strong>,
                sky,
                now: 14,
              }
            : undefined
        }
        scale={{ middle: 142.9, extent: 8 }}
        hourTitle={hourName}
        marks={[6, 12, 18].map((hour) => ({ hour, label: hourName(hour) }))}
        rows={HOURLY.map(([name, ...stretch]) => {
          const prices = stretch.flatMap(([price, hours]) =>
            Array.from({ length: hours }, () => price),
          )
          return {
            id: name,
            label: name,
            name: <strong className="text-sm">{name}</strong>,
            prices,
            rest: prices[prices.length - 1],
            turns: sky?.turns,
          }
        })}
      />
    </Shot>
  )
}

// Twelve days' highest and lowest prices, from the top of the picture.
const DAILY_RANGES = [
  [22, 50],
  [20, 46],
  [4, 34],
  [8, 38],
  [12, 42],
  [24, 48],
  [28, 56],
  [2, 30],
  [6, 40],
  [16, 46],
  [26, 54],
  [32, 62],
]

// The site's mark, as the header shows it.
function Mark() {
  return <span aria-hidden className="size-3 shrink-0 bg-foreground" />
}

// The price history page's first rows, as placeholder bars.
function Page() {
  return (
    <div className="grid flex-1 gap-2 px-3 py-4">
      <span className="h-2 w-2/5 rounded-sm bg-muted" />
      <span className="h-12 rounded-md bg-muted" />
    </div>
  )
}

// The map's fuel toggle in dark mode, with the selected fuel styled as given.
function Fuels({ selected }: { selected: string }) {
  return (
    <div className="dark flex bg-background p-3 text-foreground">
      {FUELS.map((fuel, i) => (
        <span
          key={fuel}
          className={cn(
            'border border-input px-2.5 py-1.5',
            i > 0 && 'border-l-0',
            i === 0 ? cn('rounded-l-md', selected) : 'bg-background',
            i === FUELS.length - 1 && 'rounded-r-md',
          )}
        >
          {fuelLabel(fuel)}
        </span>
      ))}
    </div>
  )
}

// The browser's address bar on the English price history page.
function Address({ path }: { path: string }) {
  return (
    <div className="p-3">
      <div className="rounded-md border bg-muted px-2.5 py-1.5 font-mono">
        gas.puuid.com{path}
      </div>
    </div>
  )
}
