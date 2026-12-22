import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  addressOf,
  daysCount,
  inTown,
  stationsCount,
  tankSaving,
  townAndStreet,
} from './i18n'
import { getLocale } from '#/paraglide/runtime'

vi.mock('#/paraglide/runtime', { spy: true })

const speak = (locale: 'fr' | 'en') =>
  vi.mocked(getLocale).mockReturnValue(locale)
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')

afterEach(() => {
  vi.mocked(getLocale).mockReset()
})

describe('inTown', () => {
  it('contracts French articles', () => {
    speak('fr')
    expect(
      ['Québec', 'Le Bic', 'Les Cèdres', 'La Tuque', 'Lévis'].map(inTown),
    ).toEqual(['à Québec', 'au Bic', 'aux Cèdres', 'à La Tuque', 'à Lévis'])
    speak('en')
    expect(inTown('Les Cèdres')).toBe('in Les Cèdres')
  })
})

describe('addresses', () => {
  it('have the town as it is spelled, without what isn’t the street', () => {
    const station = {
      address: '1 rue du Pont, CP 231, LA TUQUE',
      city: 'La Tuque',
    }
    expect(addressOf(station)).toBe('1 rue du Pont, La Tuque')
    expect(townAndStreet(station)).toBe('La Tuque, 1 rue du Pont')
    expect(addressOf({ address: '300 rte 138', city: '' })).toBe('300 rte 138')
  })
})

describe('counts', () => {
  it('follow the plural rules of the language', () => {
    speak('fr')
    expect([0, 1, 2].map(daysCount)).toEqual(['0 jour', '1 jour', '2 jours'])
    speak('en')
    expect([0, 1, 2].map(stationsCount)).toEqual([
      '0 stations',
      '1 station',
      '2 stations',
    ])
  })
})

describe('tankSaving', () => {
  it('rounds dollars and keeps small change', () => {
    speak('fr')
    expect(plain(tankSaving(-7))).toBe('4 $')
    expect(plain(tankSaving(1.5))).toBe('0,75 $')
  })
})
