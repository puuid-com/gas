import { describe, expect, it } from 'vitest'
import { formatDate, formatDay, formatDollars, formatDuration } from './format'

const noon = (year: number, month: number, day: number) =>
  Date.UTC(year, month - 1, day, 17) / 1000
const NOW = noon(2026, 12, 22) * 1000
/** Newer browsers and older ones put different spaces in there. */
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ')

describe('dates', () => {
  it('are written as Quebec does, with the year once it is another one', () => {
    expect(formatDay(noon(2026, 12, 1), 'fr', NOW)).toBe('1er déc.')
    expect(formatDate(noon(2026, 12, 1), 'fr', NOW)).toBe('1er décembre')
    expect(formatDate(noon(2026, 12, 11), 'fr', NOW)).toBe('11 décembre')
    expect(formatDate(noon(2026, 12, 1), 'en', NOW)).toBe('December 1')
    expect(formatDate(noon(2025, 12, 1), 'fr', NOW)).toBe('1er décembre 2025')
  })
})

describe('formatDuration', () => {
  it('stays on one line', () => {
    expect(formatDuration(205, 'fr')).toBe('3\u00a0h\u00a025')
    expect(formatDuration(120, 'en')).toBe('2\u00a0h')
    expect(formatDuration(0.2, 'fr')).toBe('1\u00a0min')
  })
})

describe('formatDollars', () => {
  it('drops the cents when rounded', () => {
    expect(plain(formatDollars(4.5, 'fr'))).toBe('4,50 $')
    expect(plain(formatDollars(8.4, 'fr', true))).toBe('8 $')
    expect(formatDollars(8.4, 'en', true)).toBe('$8')
  })
})
