import { lazyRouteComponent } from '@tanstack/react-router'
import { LazyDialog } from '#/components/LazyDialog'
import type { PlaceRef } from '#/lib/today'

const load = () => import('./PlaceSearch')
const PlaceSearch = lazyRouteComponent(load)

export type PickedPlace = PlaceRef | { station: string }

type Props =
  | {
      trigger: React.ReactNode
      /** Undefined is wherever they are. */
      onPick: (place?: PlaceRef) => void
      stations?: false
    }
  | {
      trigger: React.ReactNode
      onPick: (place?: PickedPlace) => void
      /** Single stations can be picked too. */
      stations: true
    }

/** Where prices are looked at. */
export function PlacePicker({ trigger, onPick, stations = false }: Props) {
  return (
    <LazyDialog trigger={trigger} load={load}>
      {(dialog) => (
        <PlaceSearch
          {...dialog}
          stations={stations}
          onPick={(place) => {
            dialog.onOpenChange(false)
            onPick(place as PlaceRef | undefined)
          }}
        />
      )}
    </LazyDialog>
  )
}
