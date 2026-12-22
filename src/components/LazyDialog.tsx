import { Suspense, useState } from 'react'
import { Slot } from 'radix-ui'

/**
 * An iPhone only opens its keyboard during a tap. Hold it open from the tap
 * until the search box is there to take over.
 */
function holdKeyboard() {
  if (!matchMedia('(pointer: coarse)').matches) return
  const input = document.createElement('input')
  input.ariaHidden = 'true'
  // Under 16 px, the page would zoom in on it.
  input.style.cssText =
    'position:fixed;top:0;opacity:0;font-size:16px;pointer-events:none'
  document.body.appendChild(input)
  input.focus({ preventScroll: true })
  setTimeout(() => input.remove(), 2_000)
}

export interface DialogState {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** A button and the search it opens, which is only fetched once it's wanted. */
export function LazyDialog({
  trigger,
  load,
  children,
}: {
  trigger: React.ReactNode
  /** Fetch the dialog ahead of the tap. */
  load: () => Promise<unknown>
  children: (dialog: DialogState) => React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  /** How many times it was opened: each one starts afresh. */
  const [times, setTimes] = useState(0)
  return (
    <>
      <Slot.Root
        aria-haspopup="dialog"
        aria-expanded={open}
        onPointerEnter={() => void load()}
        onFocus={() => void load()}
        onClick={() => {
          holdKeyboard()
          setTimes(times + 1)
          setOpen(true)
        }}
      >
        {trigger}
      </Slot.Root>
      {times > 0 && (
        <Suspense key={times}>
          {children({ open, onOpenChange: setOpen })}
        </Suspense>
      )}
    </>
  )
}
