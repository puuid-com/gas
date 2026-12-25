import vehicles from '#/assets/vehicles.avif'
import { cn } from '#/lib/utils'

/** Columns in the render from art/vehicles.blend, left to right. */
const MODELS = [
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

/** Rows of the sprite sheet, from green through yellow to red. */
const PAINTS = 5

/** The 3D vehicles that were on Today's road from 1.27 to 1.29. */
export function RoadVehicle({
  model,
  tier,
  className,
}: {
  model: (typeof MODELS)[number]
  tier: number
  className: string
}) {
  const x = MODELS.indexOf(model) / (MODELS.length - 1)
  const y = tier / (PAINTS - 1)
  return (
    <span
      aria-hidden
      className={cn(
        'absolute aspect-[8/5] translate-y-[32%] bg-no-repeat drop-shadow-md',
        className,
      )}
      style={{
        backgroundImage: `url(${vehicles})`,
        backgroundSize: `${MODELS.length * 100}% ${PAINTS * 100}%`,
        backgroundPosition: `${x * 100}% ${y * 100}%`,
      }}
    />
  )
}
