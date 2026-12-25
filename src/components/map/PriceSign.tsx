import { PumpPrice } from '#/components/PumpPrice'
import { stationTitle } from '#/lib/i18n'
import { cn } from '#/lib/utils'
import type { Station } from '#/lib/stations'

/** The price to look at, on a sign by the road. The others are drawn tags. */
export function PriceSign({
  station,
  price,
  className,
}: {
  station: Station
  price: number
  className?: string
}) {
  return (
    <>
      <span
        className={cn(
          'rounded-xl border-2 border-foreground bg-primary px-2.5 py-1.5 font-sans text-3xl text-primary-foreground shadow-float group-focus-visible:ring-2 group-focus-visible:ring-ring dark:border-background',
          className,
        )}
      >
        <span className="sr-only">{stationTitle(station)}</span>
        <PumpPrice price={price} />
      </span>
      <span
        aria-hidden
        className="h-3 w-1.5 rounded-b-full bg-foreground dark:bg-background"
      />
    </>
  )
}
