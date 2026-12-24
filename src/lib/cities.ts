import { boundsOf, distanceKm } from './geo'
import { slugify } from './stations'
import type { Bounds, LngLat } from './geo'
import type { Station } from './stations'

export interface City {
  /** Accent-free and lowercase, so links survive the feed's spelling. */
  id: string
  name: string
  region: string
  stations: Array<Station>
  bounds: Bounds
}

/** Two groups this far apart are different towns sharing a name. */
const SAME_TOWN_KM = 40

/** "St-Jérôme" and "saint jerome" → "saint-jerome". */
export function cityKey(name: string) {
  return slugify(name).replace(
    /(^|-)(st|ste)-/g,
    (_, before: string, word: string) =>
      `${before}${word === 'st' ? 'saint' : 'sainte'}-`,
  )
}

/** "Plessisville (ville & paroisse)" → "Plessisville" */
function cleanName(name: string) {
  return name.replace(/\s*\(.*\)$/, '').replace(/-\s+/g, '-')
}

/**
 * The ids a town's stations can go by: its name, with the region after it when
 * two towns share one. Which of the two is up to `groupCities`.
 */
export function cityIds({ city, region }: { city: string; region: string }) {
  const key = cityKey(cleanName(city))
  return [key, `${key}-${slugify(region)}`]
}

function mostCommon(values: ReadonlyArray<string>) {
  const counts = new Map<string, number>()
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1)
  return [...counts].reduce((a, b) => (b[1] > a[1] ? b : a))[0]
}

function groupBy(
  stations: ReadonlyArray<Station>,
  key: (s: Station) => string,
) {
  const groups = new Map<string, Array<Station>>()
  for (const s of stations) {
    const k = key(s)
    const group = groups.get(k)
    if (group) group.push(s)
    else groups.set(k, [s])
  }
  return groups
}

/**
 * The cities that have stations, by id. The feed spells them several ways
 * ("SHERBROOKE", "St-Jean"), and a few names belong to two towns: those get
 * their region in the id.
 */
export function groupCities(
  stations: ReadonlyArray<Station>,
): Map<string, City> {
  const cities = new Map<string, City>()
  const add = (id: string, group: Array<Station>) =>
    cities.set(id, {
      id,
      name: mostCommon(group.map((s) => cleanName(s.city))),
      region: mostCommon(group.map((s) => s.region)),
      stations: group,
      bounds: boundsOf(group)!,
    })

  for (const [key, group] of groupBy(stations, (s) =>
    cityKey(cleanName(s.city)),
  )) {
    if (!key) continue
    const byRegion = [...groupBy(group, (s) => s.region)]
    // A station filed under the wrong region is still in the same town.
    const apart = byRegion.some(
      ([, g]) => distanceKm(g[0], group[0]) > SAME_TOWN_KM,
    )
    if (apart)
      for (const [region, g] of byRegion) add(`${key}-${slugify(region)}`, g)
    else add(key, group)
  }
  return cities
}

/** Cities with a word starting like `text`; exact names, then the biggest. */
export function findCities(
  cities: Iterable<City>,
  text: string,
  limit: number,
): Array<City> {
  const query = cityKey(text)
  if (!query) return []
  const hits: Array<{ city: City; score: number }> = []
  for (const city of cities) {
    const key = cityKey(city.name)
    if (key === query) hits.push({ city, score: 0 })
    else if (key.startsWith(query)) hits.push({ city, score: 1 })
    else if (key.includes(`-${query}`)) hits.push({ city, score: 2 })
  }
  return hits
    .sort(
      (a, b) =>
        a.score - b.score || b.city.stations.length - a.city.stations.length,
    )
    .slice(0, limit)
    .map((h) => h.city)
}

/** Whether a geocoder result is just one of these cities again. */
export function isListedCity(
  place: { name: string; lng: number; lat: number },
  cities: ReadonlyArray<City>,
) {
  const key = cityKey(place.name)
  return cities.some(
    (c) =>
      cityKey(c.name) === key &&
      c.stations.some((s) => distanceKm(s, place) < SAME_TOWN_KM),
  )
}

/** Past this, the closest town isn't where someone is. */
const NEARBY_KM = 30

/** The city of the station closest to a point. */
export function cityNear(cities: Iterable<City>, point: LngLat) {
  let nearest: City | undefined
  let km = NEARBY_KM
  for (const city of cities) {
    for (const station of city.stations) {
      const away = distanceKm(point, station)
      if (away < km) [nearest, km] = [city, away]
    }
  }
  return nearest
}
