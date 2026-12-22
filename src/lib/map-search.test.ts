import { describe, expect, it } from 'vitest'
import { isTrip, placeSearch, searchSchema } from './map-search'

describe('map links', () => {
  it('keep working whatever is wrong with them', () => {
    expect(searchSchema.parse({})).toEqual({
      fuel: 'regular',
      view: 'map',
      tab: 'stations',
    })
    expect(
      searchSchema.parse({ fuel: 'kerosene', to: 'nowhere', toName: 2020 }),
    ).toMatchObject({ fuel: 'regular', to: undefined, toName: '2020' })
  })

  it('are about a trip once there is somewhere to go', () => {
    expect(isTrip({ tab: 'trip' })).toBe(true)
    expect(isTrip({ to: '45.5,-73.5' })).toBe(true)
    expect(isTrip({ tab: 'regions' })).toBe(false)
  })

  it('name a town before its region, or nothing for all of Quebec', () => {
    expect(placeSearch({ city: 'laval', region: 'Laval' })).toEqual({
      city: 'laval',
    })
    expect(placeSearch({ region: 'Laval' })).toEqual({ region: 'Laval' })
    expect(placeSearch({ region: '' })).toEqual({})
    expect(placeSearch()).toEqual({})
  })
})
