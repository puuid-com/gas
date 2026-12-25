import { IconMinus, IconPlus } from '@tabler/icons-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'
import type { Map as MapLibreMap } from 'maplibre-gl'

/** For where there's no pinching. */
export function ZoomButtons({
  map,
}: {
  map?: Pick<MapLibreMap, 'zoomIn' | 'zoomOut'> | null
}) {
  return (
    <div className="hidden flex-col rounded-full bg-card shadow-float lg:flex">
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label={m.zoom_in()}
        // Moved by hand, like a pinch.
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
