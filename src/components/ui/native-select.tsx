import type * as React from 'react'
import { IconSelector } from '@tabler/icons-react'
import { cn } from 'cn'

/** The phone's or the browser's own list of choices. */
function NativeSelect({ className, ...props }: React.ComponentProps<'select'>) {
  return (
    <div
      className={cn(
        'group/native-select relative w-fit has-[select:disabled]:opacity-50',
        className,
      )}
      data-slot="native-select-wrapper"
    >
      <select
        data-slot="native-select"
        // Under 16 px, iPhones zoom the page in when it opens.
        className="h-11 w-full min-w-0 cursor-pointer appearance-none rounded-full bg-secondary pr-8 pl-3.5 text-base font-medium transition-colors outline-none select-none hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)] focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none lg:text-sm"
        {...props}
      />
      <IconSelector
        className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground select-none"
        aria-hidden="true"
        data-slot="native-select-icon"
      />
    </div>
  )
}

function NativeSelectOption({
  className,
  ...props
}: React.ComponentProps<'option'>) {
  return (
    <option
      data-slot="native-select-option"
      className={cn('bg-[Canvas] text-[CanvasText]', className)}
      {...props}
    />
  )
}

export { NativeSelect, NativeSelectOption }
