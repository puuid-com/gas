import { MODELS } from './vehicles'
import vehicles from '#/assets/vehicles.avif'
import { cn } from '#/lib/utils'
import type { Model } from './vehicles'

/** Rows of the sprite sheet, from green through yellow to red. */
const PAINTS = 5

export function RoadVehicle({
  model,
  tier,
  className,
}: {
  model: Model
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
        // Each model hits the bumps at a different time.
        animationDelay: `${-x * 2}s`,
      }}
    />
  )
}
