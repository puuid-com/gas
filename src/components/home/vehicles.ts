/** Columns in the render from art/vehicles.blend, left to right. */
export const MODELS = [
  'hatchback',
  'pickup',
  'supercar',
  'coupe',
  'off-road',
  'wagon',
  'taxi',
  'convertible',
  'camper',
  'formula',
  'dump-truck',
  'box-truck',
  'tanker',
  'vintage',
] as const

export type Model = (typeof MODELS)[number]

/** Draw once per page load, one different model for each weekday. */
export function vehiclesForWeek() {
  const available = [...MODELS]
  return Array.from({ length: 7 }, () => {
    const index = Math.floor(Math.random() * available.length)
    return available.splice(index, 1)[0]
  })
}
