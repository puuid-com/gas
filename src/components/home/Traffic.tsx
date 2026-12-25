import { RoadCar } from './RoadCar'
import { cn } from '#/lib/utils'
import type { Paint } from './RoadCar'

/** How far along the road each one starts, on the way there and back. */
const CARS: ReadonlyArray<{
  paint: Paint
  at: number
  back?: boolean
  /** Only where there is road enough for it. */
  wide?: boolean
}> = [
  { paint: 'white', at: 0.05 },
  { paint: 'graphite', at: 0.2, wide: true },
  { paint: 'black', at: 0.36 },
  { paint: 'silver', at: 0.55, wide: true },
  { paint: 'grey', at: 0.72 },
  { paint: 'silver', at: 0.22, back: true },
  { paint: 'white', at: 0.43, back: true, wide: true },
  { paint: 'graphite', at: 0.68, back: true },
  { paint: 'black', at: 0.9, back: true, wide: true },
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
      {CARS.map(({ paint, at, back, wide }) => (
        <RoadCar
          key={at}
          paint={paint}
          className={cn(
            'road-car absolute top-0 left-0 w-6.5 [offset-anchor:50%_-1px] md:w-8',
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
