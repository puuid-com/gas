import { lazy } from 'react'
import { IconCircleDot, IconMapPinFilled, IconX } from '@tabler/icons-react'
import { LazyDialog } from '#/components/LazyDialog'
import { Button } from '#/components/ui/button'
import { useAppSearch } from '#/hooks/use-app-search'
import { useTripActions } from '#/hooks/use-trip'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { Place } from '#/lib/places'

const load = () => import('./AddressSearch')
const AddressSearch = lazy(load)

/** From here to there. */
export function TripFields() {
  const { from, fromName, to, toName } = useAppSearch()
  const { setOrigin, setDestination, clear } = useTripActions()
  return (
    <div className="flex items-stretch rounded-2xl bg-muted">
      <div className="grid min-w-0 flex-1">
        <Field
          end="from"
          icon={<IconCircleDot aria-hidden className="size-5 text-user" />}
          label={m.trip_from()}
          value={from ? (fromName ?? from) : m.my_location()}
          onPick={setOrigin}
        />
        <hr className="mr-4 ml-12" />
        <Field
          end="to"
          icon={<IconMapPinFilled aria-hidden className="size-5" />}
          label={m.trip_to()}
          value={to && (toName ?? to)}
          onPick={(place) => place && setDestination(place)}
        />
      </div>
      {to && (
        <Button
          variant="ghost"
          size="icon-lg"
          className="mr-1 self-center"
          aria-label={m.trip_clear()}
          onClick={clear}
        >
          <IconX />
        </Button>
      )}
    </div>
  )
}

function Field({
  end,
  icon,
  label,
  value,
  onPick,
}: {
  end: 'from' | 'to'
  icon: React.ReactNode
  label: string
  value?: string
  onPick: (place: Place | null) => void
}) {
  return (
    <LazyDialog
      load={load}
      trigger={
        <button
          type="button"
          className="flex h-15 min-w-0 items-center gap-3 rounded-2xl px-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          {icon}
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block text-[13px] text-muted-foreground">
              {label}
            </span>
            <span
              className={cn(
                'block truncate text-base',
                value ? 'font-semibold' : 'text-muted-foreground',
              )}
            >
              {value ?? m.trip_type_address()}
            </span>
          </span>
        </button>
      }
    >
      {(dialog) => <AddressSearch {...dialog} end={end} onPick={onPick} />}
    </LazyDialog>
  )
}
