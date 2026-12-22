import { cn } from 'cn'

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden
      className={cn('rounded-lg bg-foreground/8', className)}
      {...props}
    />
  )
}

export { Skeleton }
