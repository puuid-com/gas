import { describe, expect, it } from 'vitest'
import { formatScope, parseScope } from './scope'

describe('the front page cookie', () => {
  it('comes back as it was saved', () => {
    for (const scope of [
      { fuel: 'diesel', place: { city: 'trois-rivieres' } },
      { fuel: 'super', place: { region: 'Bas-Saint-Laurent' } },
      // All of Quebec, which isn't the same as never having picked.
      { fuel: 'regular', place: { region: '' } },
      { fuel: 'regular' },
    ] as const)
      expect(parseScope(formatScope(scope))).toEqual(scope)
  })

  it('ignores what it does not know', () => {
    expect(parseScope(undefined)).toEqual({ fuel: 'regular' })
    expect(parseScope('fuel=kerosene&town=x')).toEqual({ fuel: 'regular' })
  })
})
