import { searchKey } from './history'
import type { Station } from './stations'

const keys = new WeakMap<Station, { names: string; all: string }>()

/** What a station can be found by, accent-free and lowercase. */
function keysOf(station: Station) {
  let key = keys.get(station)
  if (!key) {
    const names = `${station.brand ?? ''} ${station.name}`
    key = {
      names: searchKey(names),
      all: searchKey(`${names} ${station.address} ${station.postalCode}`),
    }
    keys.set(station, key)
  }
  return key
}

const wordsOf = (text: string) => searchKey(text).split(/\s+/).filter(Boolean)

/** Every word is somewhere in the text, in any order. */
const hasWords = (text: string, words: ReadonlyArray<string>) =>
  words.every((word) => text.includes(word))

/** Stations with every word somewhere in their name or address. */
export function matchStations(stations: ReadonlyArray<Station>, text: string) {
  const words = wordsOf(text)
  return stations.filter((s) => hasWords(keysOf(s).all, words))
}

/**
 * Whether the words name the station and not just its street: "costco" means
 * the stations, while "sherbrooke" more likely means the city.
 */
export const isNamed = (station: Station, text: string) =>
  hasWords(keysOf(station).names, wordsOf(text))
