import type { Standing } from '#/lib/price-patterns'

/**
 * Green for the past month's low prices to red for its high ones, gray in
 * between. `at` places a price along the gradient, in percent.
 */
export function priceColours(
  { levels, typical }: Pick<Standing, 'levels' | 'typical'>,
  at: (price: number) => number,
) {
  const stops: Array<[tier: number, price: number]> = [
    [0, levels.low],
    [1, (levels.low + typical) / 2],
    [2, typical],
    [3, (levels.high + typical) / 2],
    [4, levels.high],
  ]
  return `linear-gradient(90deg, ${stops
    .map(([tier, price]) => `var(--tier-${tier}) ${at(price).toFixed(1)}%`)
    .join(', ')})`
}
