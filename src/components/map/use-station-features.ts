import { useMemo } from 'react'
import { useSelector } from '@tanstack/react-store'
import type { Feature, FeatureCollection, LineString, Point } from 'geojson'

import { useAppSearch } from '#/hooks/use-app-search'
import { getFuelStats, useCity, useStations } from '#/hooks/use-stations'
import { useTripProgress } from '#/hooks/use-trip'
import { formatPrice } from '#/lib/format'
import {
  rateAhead,
  stationsAheadByHeading,
  stationsAheadOnRoute,
} from '#/lib/pricing'
import { locationStore } from '#/stores/location'
import { getLocale } from '#/paraglide/runtime'
import type { Trip } from '#/hooks/use-trip'
import type { LngLat } from '#/lib/geo'
import type { AlongRoute, FuelStats, Tier } from '#/lib/pricing'
import type { Station } from '#/lib/stations'

interface StationProps {
  id: string
  region: string
  price: number
  label: string
  tier: Tier | -1
  star: boolean
  /** Outside the chosen region or trip corridor. */
  dim: boolean
}

type DriveTiers = Map<string, Tier>
type Mark = Pick<StationProps, 'tier' | 'star' | 'dim'>

/** How a station is coloured: against the road ahead, the trip or its region. */
function markFor(
  s: Station,
  driveTiers: DriveTiers | null,
  along: AlongRoute | null,
  stats: FuelStats,
  region: string | undefined,
): Mark {
  if (driveTiers) {
    const tier = driveTiers.get(s.id)
    return { tier: tier ?? -1, star: tier === 0, dim: tier == null }
  }
  if (along) {
    const tier = along.tiers.get(s.id)
    return {
      tier: tier ?? -1,
      star: along.cheapestIds.has(s.id),
      dim: tier == null,
    }
  }
  const rank = stats.ranks.get(s.id)
  return {
    tier: rank?.tier ?? -1,
    star: rank?.regionCheapest ?? false,
    dim: region != null && s.region !== region,
  }
}

/** The stations the map draws, with the region that fades the others. */
function useShownStations() {
  const { stations } = useStations()
  const { region } = useAppSearch()
  const city = useCity()
  // A chosen city hides every other station; a region only fades them.
  return city
    ? { shown: city.stations, region: undefined }
    : { shown: stations, region }
}

function useDriveTiers(trip: Trip): DriveTiers | null {
  const { shown, region } = useShownStations()
  const { fuel } = useAppSearch()
  const fix = useSelector(locationStore, (s) => s.fix)
  const driving = useSelector(locationStore, (s) => s.driving)
  const aheadKm = useSelector(locationStore, (s) => s.aheadKm)
  const tripRange = useSelector(locationStore, (s) => s.tripRange)
  const { along } = trip
  // Whole km, so driving rebuilds the features once per km rather than per fix.
  const { travelledKm } = useTripProgress(trip)
  const passedKm = travelledKm == null ? null : Math.floor(travelledKm)
  const onRoute = along != null && passedKm != null

  // Driving, colour only what's ahead, against each other: down the route on
  // a trip, else in the direction of travel. A coarse position and course keep
  // the pins from flickering on every fix.
  const spot = driving && !onRoute ? fix : null
  const cellLat = spot ? Math.round(spot.lat * 400) / 400 : null
  const cellLng = spot ? Math.round(spot.lng * 280) / 280 : null
  const cellHeading =
    spot?.heading == null ? null : (Math.round(spot.heading / 15) * 15) % 360
  return useMemo(() => {
    const tiered = (stops: Parameters<typeof rateAhead>[0]) =>
      new Map(rateAhead(stops).map((s) => [s.station.id, s.tier]))
    if (along && passedKm != null) {
      const rangeKm = tripRange === 'trip' ? Infinity : tripRange
      return tiered(stationsAheadOnRoute(along, passedKm, rangeKm))
    }
    if (cellLat == null || cellLng == null) return null
    const pool = region ? shown.filter((s) => s.region === region) : shown
    return tiered(
      stationsAheadByHeading(
        pool,
        fuel,
        { lat: cellLat, lng: cellLng },
        cellHeading,
        aheadKm,
      ),
    )
  }, [
    along,
    passedKm,
    tripRange,
    cellLat,
    cellLng,
    cellHeading,
    shown,
    fuel,
    region,
    aheadKm,
  ])
}

export function useStationFeatures(
  trip: Trip,
): FeatureCollection<Point, StationProps> {
  const { stations } = useStations()
  const { shown, region } = useShownStations()
  const { fuel } = useAppSearch()
  const locale = getLocale()
  // Ranks stay regional, so a city's colours say how it compares around it.
  const stats = getFuelStats(stations, fuel)
  const driveTiers = useDriveTiers(trip)
  const { along } = trip

  return useMemo(
    () => ({
      type: 'FeatureCollection',
      features: shown.map((s) => {
        const price = s.prices[fuel]
        return {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [s.lng, s.lat] },
          properties: {
            id: s.id,
            region: s.region,
            price: price ?? 9999,
            label: price == null ? '' : formatPrice(price, locale),
            ...markFor(s, driveTiers, along, stats, region),
          },
        }
      }),
    }),
    [shown, fuel, stats, locale, along, driveTiers, region],
  )
}

export function lineFeature(
  coords: ReadonlyArray<[number, number]>,
): Feature<LineString> {
  return {
    type: 'Feature',
    geometry: { type: 'LineString', coordinates: [...coords] },
    properties: {},
  }
}

export const lineTo = (from: LngLat, to: LngLat) =>
  lineFeature([
    [from.lng, from.lat],
    [to.lng, to.lat],
  ])
