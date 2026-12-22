import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '#/components/ui/command'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '#/components/ui/dialog'
import { cn } from '#/lib/utils'
import { m } from '#/paraglide/messages'
import type { DialogState } from '#/components/LazyDialog'

/** A search box over the page, with what it finds under it as one types. */
export function SearchDialog({
  title,
  placeholder,
  query,
  onQuery,
  searching = false,
  empty,
  children,
  ...dialog
}: DialogState & {
  title: string
  placeholder: string
  query: string
  onQuery: (query: string) => void
  /** Still looking: an empty list doesn't mean there is nothing yet. */
  searching?: boolean
  /** Why there's nothing, when it isn't that nothing matched. */
  empty?: string
  children: React.ReactNode
}) {
  return (
    <Dialog {...dialog}>
      <DialogContent
        showCloseButton={false}
        // Near the top, so a phone's keyboard leaves the results in view.
        className="top-[max(env(safe-area-inset-top),1rem)] translate-y-0 gap-0 p-0 sm:top-[12vh] sm:max-w-lg"
      >
        <DialogTitle className="sr-only">{title}</DialogTitle>
        <DialogDescription className="sr-only">{placeholder}</DialogDescription>
        <Command shouldFilter={false} loop>
          <CommandInput
            value={query}
            onValueChange={onQuery}
            placeholder={placeholder}
          />
          <CommandList
            aria-busy={searching}
            className="max-h-[min(26rem,60dvh)]"
          >
            <CommandEmpty>
              {searching ? m.places_searching() : (empty ?? m.no_results())}
            </CommandEmpty>
            {children}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  )
}

/** One thing the search found: what it is, and where. */
export function Hit({
  icon: Icon,
  name,
  detail,
  aside,
  iconClassName,
  ...props
}: Omit<React.ComponentProps<typeof CommandItem>, 'children'> & {
  icon: React.ComponentType<{ className?: string }>
  name: string
  detail?: string
  aside?: React.ReactNode
  iconClassName?: string
}) {
  return (
    <CommandItem {...props}>
      <Icon className={cn('text-muted-foreground', iconClassName)} />
      <span className="min-w-0 flex-1">
        <span className="block truncate">{name}</span>
        {detail && (
          <span className="block truncate text-[13px] text-muted-foreground">
            {detail}
          </span>
        )}
      </span>
      {aside}
    </CommandItem>
  )
}
