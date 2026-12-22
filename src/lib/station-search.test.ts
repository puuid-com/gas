import { describe, expect, it } from 'vitest'
import { isNamed, matchStations } from './station-search'
import type { Station } from './stations'

const station = (brand: string, address: string): Station => ({
  id: `${brand} ${address}`,
  name: `${brand} Québec inc.`,
  brand,
  address,
  city: '',
  postalCode: 'G1M 2S9',
  region: 'Capitale-Nationale',
  lng: -71.2,
  lat: 46.8,
  prices: { regular: 150, super: null, diesel: null },
})

const costco = station('Costco', '440 rue Bouvier, Québec')
const petro = station('Pétro-Canada', '12 rue Sherbrooke, Montréal')
const all = [costco, petro]

describe('matchStations', () => {
  it('finds every word in the name or the address, however it is typed', () => {
    expect(matchStations(all, 'COSTCO')).toEqual([costco])
    expect(matchStations(all, 'petro montreal')).toEqual([petro])
    expect(matchStations(all, 'bouvier  g1m')).toEqual([costco])
    expect(matchStations(all, 'costco montreal')).toEqual([])
    expect(matchStations(all, ' ')).toEqual(all)
  })
})

describe('isNamed', () => {
  it('tells the name of a station from its street', () => {
    expect(isNamed(petro, 'petro')).toBe(true)
    expect(isNamed(petro, 'sherbrooke')).toBe(false)
  })
})
