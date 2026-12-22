import { useMap } from 'react-map-gl/maplibre'
import {
  IconCurrentLocation,
  IconLoader2,
  IconMinus,
  IconPlus,
  IconSteeringWheel,
} from '@tabler/icons-react'
import { useSelector } from '@tanstack/react-store'
import { Button } from '#/components/ui/button'
import { useNearMe } from '#/hooks/use-near-me'
import { locationStore, setFollow, startDriving } from '#/stores/location'
import { MAP_ID } from '#/stores/map'
import { m } from '#/paraglide/messages'

/** Over the map, under the thumb: zoom, "where am I" and drive mode. */
export function MapButtons() {
  const driving = useSelector(locationStore, (s) => s.driving)
  const following = useSelector(locationStore, (s) => s.follow)
  const located = useSelector(locationStore, (s) => s.fix != null)
  const locating = useSelector(locationStore, (s) => s.status === 'locating')
  const nearMe = useNearMe()

  if (driving)
    return (
      !following && (
        <Button
          size="lg"
          className="shadow-float"
          onClick={() => setFollow(true)}
        >
          <IconCurrentLocation data-icon="inline-start" className="size-6" />
          {m.recenter()}
        </Button>
      )
    )

  const Locate = locating ? IconLoader2 : IconCurrentLocation
  return (
    <div className="flex shrink-0 flex-col items-end gap-2">
      <ZoomButtons />
      <Button
        variant="secondary"
        // Says what it does until it has.
        size={located ? 'icon-lg' : 'lg'}
        className="bg-card shadow-float"
        aria-label={located ? m.locate() : undefined}
        disabled={locating}
        onClick={() => void nearMe()}
      >
        <Locate
          aria-hidden
          data-icon={located ? undefined : 'inline-start'}
          className={
            locating ? 'size-6 motion-safe:animate-spin' : 'size-6 text-user'
          }
        />
        {!located && (locating ? m.locating() : m.near_locate())}
      </Button>
      {located && (
        <Button
          variant="secondary"
          size="lg"
          className="bg-card shadow-float"
          onClick={startDriving}
        >
          <IconSteeringWheel data-icon="inline-start" className="size-6" />
          {m.drive_start()}
        </Button>
      )}
    </div>
  )
}

/** For where there's no pinching. */
function ZoomButtons() {
  const map = useMap()[MAP_ID]
  return (
    <div className="hidden flex-col rounded-full bg-card shadow-float lg:flex">
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label={m.zoom_in()}
        // Moved by hand, like a pinch, so the list follows.
        onClick={(e) => map?.zoomIn({}, { originalEvent: e.nativeEvent })}
      >
        <IconPlus />
      </Button>
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label={m.zoom_out()}
        onClick={(e) => map?.zoomOut({}, { originalEvent: e.nativeEvent })}
      >
        <IconMinus />
      </Button>
    </div>
  )
}
