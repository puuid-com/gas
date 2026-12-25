import type { Standing } from '#/lib/price-patterns'

/** The prices that wear each colour, from cheap to expensive. */
const pricesOfTiers = ({
  levels,
  typical,
}: Pick<Standing, 'levels' | 'typical'>) => [
  levels.low,
  (levels.low + typical) / 2,
  typical,
  (levels.high + typical) / 2,
  levels.high,
]

/** The colour nearest to a price; gray before there's a month to go by. */
export function priceTier(standing: Standing | null, price: number) {
  if (!standing) return 2
  const { levels } = standing
  if (price <= levels.low) return 0
  if (price >= levels.high) return 4
  const gaps = pricesOfTiers(standing).map((p) => Math.abs(p - price))
  return gaps.indexOf(Math.min(...gaps))
}

/**
 * Green for the past month's low prices to red for its high ones, gray in
 * between. `at` places a price along the gradient, in percent.
 */
export function priceColours(
  standing: Pick<Standing, 'levels' | 'typical'>,
  at: (price: number) => number,
) {
  return `linear-gradient(90deg, ${pricesOfTiers(standing)
    .map((price, tier) => `var(--tier-${tier}) ${at(price).toFixed(1)}%`)
    .join(', ')})`
}
