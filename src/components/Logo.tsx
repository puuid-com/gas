import { cn } from '#/lib/utils'

/** A drop of gas that's glad about the price. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn('size-8 shrink-0', className)}
      aria-hidden="true"
    >
      <path
        d="M12 1.2c.6 0 1.1.3 1.5.8 2.2 2.9 6.9 8.7 6.9 13A8.3 8.3 0 0 1 12 23.2 8.3 8.3 0 0 1 3.6 15c0-4.3 4.7-10.1 6.9-13 .4-.5.9-.8 1.5-.8Z"
        className="fill-primary"
      />
      <circle cx="8.9" cy="14" r="1.25" className="fill-primary-foreground" />
      <circle cx="15.1" cy="14" r="1.25" className="fill-primary-foreground" />
      <path
        d="M8.9 16.9c.8 1.5 1.9 2.2 3.1 2.2s2.3-.7 3.1-2.2"
        fill="none"
        strokeWidth={1.5}
        strokeLinecap="round"
        className="stroke-primary-foreground"
      />
    </svg>
  )
}
