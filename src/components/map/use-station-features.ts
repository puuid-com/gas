import { useMemo } from 'react'
import { useSelector } from '@tanstack/react-store'
import type { Feature, FeatureCollection, LineString, Point } from 'geojson'

import { useAppSearch } from '#/hooks/use-app-search'
import { useStaleStations } from '#/hooks/use-stale'
import {
  useFuelStats,
  useMapPlace,
  useShownStations,
} from '#/hooks/use-stations'
import { useTripProgress } from '#/hooks/use-trip'
import { mapPrice } from '#/lib/format'
import {
  medianGap,
  rateAhead,
  stationsAheadByHeading,
  stationsAheadOnRoute,
  tierOf,
} from '#/lib/pricing'
import { locationStore } from '#/stores/location'
import type { Trip } from '#/hooks/use-trip'
import type { LngLat } from '#/lib/geo'
import type { MapPrices } from '#/hooks/use-map-prices'
import type { AlongRoute, RatedStop, StaleIds, Tier } from '#/lib/pricing'
import type { Station } from '#/lib/stations'

interface StationProps {
  id: string
  price: number
  label: string
  tier: Tier | -1
  star: boolean
  /** Outside the chosen place or trip corridor. */
  dim: boolean
}

type DriveTiers = ReadonlyMap<string, RatedStop['tier']>
type Mark = Pick<StationProps, 'tier' | 'star' | 'dim'>

/** What the prices on the map are compared with. */
interface Comparison {
  /** Driving: each other. */
  ahead: DriveTiers | null
  /** On a trip: the others along it. */
  along: AlongRoute | null
  /** Else the usual price of what's on the map. */
  usual: number | null
  /** The lowest price of each region shows from afar. */
  lowest: ReadonlySet<string>
  stale: StaleIds
  /** The town or region picked; the others fade. */
  place: ReadonlySet<string> | null
}

function markFor(
  { id }: Station,
  price: number | null,
  { ahead, along, usual, lowest, stale, place }: Comparison,
): Mark {
  if (ahead) {
    const tier = ahead.get(id)
    return { tier: tier ?? -1, star: tier === 0, dim: tier == null }
  }
  if (along) {
    const tier = along.tiers.get(id)
    const star = along.cheapestIds.has(id)
    return { tier: tier ?? -1, star, dim: tier == null }
  }
  return {
    tier:
      price == null || usual == null || id in stale
        ? -1
        : tierOf(medianGap(price, usual)),
    star: lowest.has(id),
    dim: place != null && !place.has(id),
  }
}

function useDriveTiers(trip: Trip): DriveTiers | null {
  const stations = useShownStations()
  const { fuel } = useAppSearch()
  const stale = useStaleStations()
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
      new Map(rateAhead(stops, stale).map((s) => [s.station.id, s.tier]))
    if (along && passedKm != null) {
      const rangeKm = tripRange === 'trip' ? Infinity : tripRange
      return tiered(stationsAheadOnRoute(along, passedKm, rangeKm))
    }
    if (cellLat == null || cellLng == null) return null
    const cell = { lat: cellLat, lng: cellLng }
    return tiered(
      stationsAheadByHeading(stations, fuel, cell, cellHeading, aheadKm),
    )
  }, [
    along,
    passedKm,
    tripRange,
    cellLat,
    cellLng,
    cellHeading,
    stations,
    stale,
    fuel,
    aheadKm,
  ])
}

export function stationFeature(
  { id, lng, lat }: Station,
  price: number | null,
  mark: Mark,
): Feature<Point, StationProps> {
  return {
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [lng, lat] },
    properties: {
      id,
      price: price ?? 9999,
      label: price == null ? '' : mapPrice(price),
      ...mark,
    },
  }
}

/** Every station on the map, with its price and the colour it's in. */
export function useStationFeatures({
  trip,
  nearby,
}: MapPrices): FeatureCollection<Point, StationProps> {
  const stations = useShownStations()
  const { fuel } = useAppSearch()
  const { cheapestIds: lowest, province } = useFuelStats()
  const stale = useStaleStations()
  const ahead = useDriveTiers(trip)
  const { along } = trip
  const place = useMapPlace()?.stations
  // The same as the list, so green there is green here.
  const usual = (nearby?.range ?? province)?.median ?? null

  return useMemo(() => {
    const comparison: Comparison = {
      ahead,
      along,
      usual,
      lowest,
      stale,
      place: place ? new Set(place.map((s) => s.id)) : null,
    }
    return {
      type: 'FeatureCollection',
      features: stations.map((s) => {
        const price = s.prices[fuel]
        return stationFeature(s, price, markFor(s, price, comparison))
      }),
    }
  }, [stations, fuel, usual, lowest, stale, along, ahead, place])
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
