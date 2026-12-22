import { describe, expect, it } from 'vitest'
import { cityNear, findCities, groupCities, isListedCity } from './cities'
import type { Station } from './stations'

let n = 0
const station = (
  city: string,
  region = 'Estrie',
  lng = -71.9,
  lat = 45.4,
): Station => ({
  id: `s${n++}`,
  name: 'Station',
  brand: null,
  address: `1 rue Principale, ${city}`,
  city,
  postalCode: '',
  region,
  lng,
  lat,
  prices: { regular: 150, super: null, diesel: null },
})

describe('groupCities', () => {
  it('merges the spellings of one city under its usual name', () => {
    const cities = groupCities([
      station('St-Jérôme'),
      station('Saint-Jérôme'),
      station('Saint-Jérôme'),
      station('Plessisville (ville & paroisse)'),
      station('Plessisville'),
    ])
    expect([...cities.keys()]).toEqual(['saint-jerome', 'plessisville'])
    expect(cities.get('saint-jerome')).toMatchObject({ name: 'Saint-Jérôme' })
    expect(cities.get('saint-jerome')?.stations).toHaveLength(3)
    expect(cities.get('plessisville')?.name).toBe('Plessisville')
  })

  it('keeps distant towns sharing a name apart', () => {
    const cities = groupCities([
      station('Saint-Isidore', 'Montérégie', -73.7, 45.3),
      station('Saint-Isidore', 'Chaudière-Appalaches', -71.1, 46.6),
    ])
    expect([...cities.keys()]).toEqual([
      'saint-isidore-monteregie',
      'saint-isidore-chaudiere-appalaches',
    ])
  })

  it('keeps a city whole when a station has the wrong region', () => {
    const cities = groupCities([
      station('Mont-Royal', 'Montréal'),
      station('Mont-Royal', 'Autre'),
    ])
    expect(cities.get('mont-royal')?.stations).toHaveLength(2)
  })

  it('skips stations without a city', () => {
    expect(groupCities([station('')]).size).toBe(0)
  })
})

describe('findCities', () => {
  const cities = [
    ...groupCities([
      station('Montréal-Est'),
      station('Montréal'),
      station('Saint-Jérôme'),
      station('La Tuque'),
      station('Mont-Royal'),
      station('Mont-Royal'),
    ]).values(),
  ]
  const names = (text: string) => findCities(cities, text, 4).map((c) => c.name)

  it('ignores case, accents and how Saint is written', () => {
    expect(names('MONTREAL')).toEqual(['Montréal', 'Montréal-Est'])
    expect(names('st jerome')).toEqual(['Saint-Jérôme'])
  })

  it('matches the start of any word, biggest city first', () => {
    expect(names('tuq')).toEqual(['La Tuque'])
    expect(names('mont')[0]).toBe('Mont-Royal')
    expect(names('real')).toEqual([])
    expect(names('  ')).toEqual([])
  })
})

describe('isListedCity', () => {
  const cities = [...groupCities([station('Sherbrooke')]).values()]

  it('spots the geocoder repeating a city, not a namesake elsewhere', () => {
    const name = 'Sherbrooke'
    expect(isListedCity({ name, lng: -71.89, lat: 45.4 }, cities)).toBe(true)
    expect(isListedCity({ name, lng: -73.57, lat: 45.52 }, cities)).toBe(false)
  })
})

describe('cityNear', () => {
  const cities = groupCities([
    station('Sherbrooke'),
    station('Magog', 'Estrie', -72.15, 45.27),
  ])

  it('names the town of the closest station, unless it is far', () => {
    const near = (lng: number, lat: number) =>
      cityNear(cities.values(), { lng, lat })?.name
    expect(near(-71.95, 45.38)).toBe('Sherbrooke')
    expect(near(-72.1, 45.3)).toBe('Magog')
    expect(near(-73.57, 45.5)).toBeUndefined()
  })
})
