import { Suspense, useState } from 'react'
import { lazyRouteComponent } from '@tanstack/react-router'
import { IconSettings } from '@tabler/icons-react'
import { Button } from '#/components/ui/button'
import { m } from '#/paraglide/messages'

const load = () => import('./Settings')
const Settings = lazyRouteComponent(load)

function Trigger(props: React.ComponentProps<typeof Button>) {
  return (
    <Button variant="ghost" size="icon" aria-label={m.settings()} {...props}>
      <IconSettings className="size-6" />
    </Button>
  )
}

/** The settings are only fetched once someone reaches for them. */
export function SettingsButton({ className }: { className?: string }) {
  const [asked, setAsked] = useState(false)
  const button = (
    <Trigger
      className={className}
      aria-haspopup="dialog"
      onPointerEnter={() => void load()}
      onFocus={() => void load()}
      onClick={() => setAsked(true)}
    />
  )
  if (!asked) return button
  return (
    <Suspense fallback={button}>
      <Settings trigger={<Trigger className={className} />} />
    </Suspense>
  )
}
