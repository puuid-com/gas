import { IconRefresh } from '@tabler/icons-react'
import { Button } from '#/components/ui/button'
import { RouteError } from '#/lib/routing'
import { locateOnce } from '#/stores/location'
import { m } from '#/paraglide/messages'
import type { Trip } from '#/hooks/use-trip'

/** Why a trip has nothing to show, and what would help. */
export function TripStatus({ trip }: { trip: Trip }) {
  const { route, along } = trip
  if (!trip.origin)
    return (
      <Message text={m.trip_need_start()}>
        <Button variant="secondary" onClick={() => void locateOnce()}>
          {m.locate()}
        </Button>
      </Message>
    )
  if (route.isError) {
    const { error } = route
    const none = error instanceof RouteError && error.reason === 'no_route'
    return (
      <Message text={none ? m.trip_no_route() : m.trip_failed()}>
        {!none && (
          <Button variant="secondary" onClick={() => void route.refetch()}>
            <IconRefresh data-icon="inline-start" />
            {m.retry()}
          </Button>
        )}
      </Message>
    )
  }
  if (along && !along.candidates.length)
    return <Message text={m.trip_none({ corridor: `${trip.corridorKm} km` })} />
  return null
}

function Message({
  text,
  children,
}: {
  text: string
  children?: React.ReactNode
}) {
  return (
    <div role="status" className="grid justify-items-start gap-3 py-2">
      <p className="text-muted-foreground">{text}</p>
      {children}
    </div>
  )
}
