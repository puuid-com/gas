import { expect, it } from 'vitest'
import { priceTier } from './colours'
import type { Standing } from '#/lib/price-patterns'

it('colours a price like the past month does', () => {
  const month = { levels: { low: 140, high: 160 }, typical: 150 } as Standing
  const tier = (price: number) => priceTier(month, price)
  expect([130, 140, 144, 151, 156, 160, 170].map(tier)).toEqual([
    0, 0, 1, 2, 3, 4, 4,
  ])
  expect(priceTier(null, 130)).toBe(2)
})
