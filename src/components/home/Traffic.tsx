import { RoadCar } from './RoadCar'
import { cn } from '#/lib/utils'
import type { Model, Paint } from './RoadCar'

/** How far along the road each one starts, on the way there and back. */
const CARS: ReadonlyArray<{
  model: Model
  paint: Paint
  at: number
  back?: boolean
  /** Only where there is road enough for it. */
  wide?: boolean
}> = [
  { model: 'sport', paint: 'blue', at: 0.23 },
  { model: 'wagon', paint: 'silver', at: 0.37, wide: true },
  { model: 'pickup', paint: 'orange', at: 0.5 },
  { model: 'convertible', paint: 'yellow', at: 0.61, wide: true },
  { model: 'hatchback', paint: 'lilac', at: 0.77 },
  { model: 'sedan', paint: 'white', at: 0.1, back: true, wide: true },
  { model: 'truck', paint: 'blue', at: 0.32, back: true },
  { model: 'sport', paint: 'pink', at: 0.57, back: true, wide: true },
  { model: 'camper', paint: 'aqua', at: 0.69, back: true },
]

/**
 * Cars that follow the road, each on the right of its middle. A browser that
 * can't bend their way like the road (`shape()`) has a road without cars. The
 * way is in container units: Chrome gets percentages wrong until it is resized.
 */
export function Traffic({ road }: { road: string }) {
  return (
    <div
      aria-hidden
      className="absolute inset-0 @container-[size] hidden [--drive:11s] supports-[offset-path:shape(from_0_0,line_to_1px_1px)]:block md:[--drive:20s] xl:[--drive:28s]"
    >
      {CARS.map(({ model, paint, at, back, wide }) => (
        <RoadCar
          key={`${model}-${paint}`}
          model={model}
          paint={paint}
          className={cn(
            'road-car absolute top-0 left-0 h-3 w-auto [offset-anchor:50%_-1px] md:h-3.75',
            wide && 'max-md:hidden',
          )}
          style={{
            offsetPath: road,
            offsetRotate: back ? 'reverse' : 'auto',
            // Where it stands when nothing should move.
            offsetDistance: `${(back ? 1 - at : at) * 100}%`,
            animationDirection: back ? 'reverse' : undefined,
            animationDelay: `calc(var(--drive) * ${-at})`,
          }}
        />
      ))}
    </div>
  )
}
