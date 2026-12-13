import { IconSteeringWheel } from '@tabler/icons-react'
import { Button } from '#/components/ui/button'
import { startDriving } from '#/stores/location'
import { m } from '#/paraglide/messages'

/** The way into drive mode, from whichever card is showing. */
export function DriveButton() {
  return (
    <Button
      className="h-14 shrink-0 px-5 text-lg lg:h-10 lg:text-sm"
      onClick={startDriving}
    >
      <IconSteeringWheel className="size-6 lg:size-5" />
      {m.drive_start()}
    </Button>
  )
}
