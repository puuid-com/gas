import { useId } from 'react'
import { cn } from '#/lib/utils'

/** The body, its creases and mirrors, then the glass. The same in the dark. */
const PAINTS = {
  white: ['#f4f5f6', '#b9bec7', '#12161c'],
  silver: ['#d9dce1', '#a3a9b4', '#12161c'],
  grey: ['#9ba2ae', '#6d7480', '#12161c'],
  graphite: ['#5b626f', '#8a919d', '#12161c'],
  black: ['#0f1115', '#5b626f', '#4d5664'],
} as const

export type Paint = keyof typeof PAINTS

const BODY =
  'M8 6Q3 8 3 23T8 40Q30 45 60 44Q88 43 95 37Q99 30 99 23T95 9Q88 3 60 2Q30 1 8 6Z'

/** A car from above, facing right. Its headlights are on in the dark. */
export function RoadCar({
  paint,
  className,
  style,
}: {
  paint: Paint
  className?: string
  style?: React.CSSProperties
}) {
  const beam = useId()
  const [body, trim, glass] = PAINTS[paint]
  return (
    <svg
      aria-hidden
      viewBox="0 0 100 46"
      fill="none"
      className={cn('overflow-visible', className)}
      style={style}
    >
      <linearGradient id={beam}>
        <stop stopColor="#fff3c4" stopOpacity=".5" />
        <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
      </linearGradient>
      <path
        className="hidden dark:inline"
        d="M96 9L255-14V60L96 37Z"
        fill={`url(#${beam})`}
      />
      <path d={BODY} stroke="#000" strokeOpacity=".22" strokeWidth="7" />
      <path d="M64-1h5v5h-5ZM64 42h5v5h-5Z" fill={trim} />
      <path d={BODY} fill={body} />
      {/* Windshield, rear window, then the sides. */}
      <path
        d="M58 7Q70 9 73 12Q76 23 73 34Q70 37 58 39Q61 23 58 7ZM22 10Q17 23 22 36L30 34Q27 23 30 12ZM28 6L56 5L54 8L32 9ZM28 40L56 41L54 38L32 37Z"
        fill={glass}
      />
      <path
        d="M78 11Q88 13 93 16M78 35Q88 33 93 30"
        stroke={trim}
        strokeWidth="1.5"
      />
      <path d="M91 7l5 3v5l-4-3ZM91 39l5-3v-5l-4 3Z" fill="#fffbe6" />
      <path d="M4 10h3v7h-4ZM3 29h4v7h-3Z" fill="#ff3b2f" />
    </svg>
  )
}
