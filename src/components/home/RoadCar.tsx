import { useId } from 'react'
import { cn } from '#/lib/utils'

/** Body, trim and glass. Leave red and green to the price markers. */
const PAINTS = {
  white: ['#f4f5f6', '#b9bec7', '#12161c'],
  silver: ['#d9dce1', '#a3a9b4', '#12161c'],
  grey: ['#9ba2ae', '#6d7480', '#12161c'],
  graphite: ['#5b626f', '#8a919d', '#12161c'],
  black: ['#0f1115', '#5b626f', '#4d5664'],
  blue: ['#428bff', '#1955b4', '#0e1c36'],
  orange: ['#ff983f', '#b65a23', '#292032'],
  lilac: ['#c0a2ff', '#805ac3', '#261d3c'],
  aqua: ['#50d6eb', '#1884af', '#102937'],
  yellow: ['#ffd44a', '#cd8415', '#251e26'],
  pink: ['#fa86c4', '#ba448d', '#291a32'],
} as const

/** All face right and share the same lane width, whatever their length. */
const MODELS = {
  sedan: {
    length: 100,
    mirror: 64,
    body: 'M8 6Q3 8 3 23T8 40Q30 45 60 44Q88 43 95 37Q99 30 99 23T95 9Q88 3 60 2Q30 1 8 6Z',
    glass:
      'M58 7Q70 9 73 12Q76 23 73 34Q70 37 58 39Q61 23 58 7ZM22 10Q17 23 22 36L30 34Q27 23 30 12ZM28 6L56 5L54 8L32 9ZM28 40L56 41L54 38L32 37Z',
    detail: (
      <path
        d="M78 11Q88 13 93 16M78 35Q88 33 93 30"
        stroke="currentColor"
        strokeWidth="1.5"
      />
    ),
  },
  sport: {
    length: 98,
    mirror: 60,
    body: 'M4 5Q18 0 35 4L50 6Q66 0 80 4L93 10Q101 23 93 36L80 42Q66 46 50 40L35 42Q18 46 4 41Z',
    glass:
      'M51 7Q64 8 72 14Q76 23 72 32Q64 38 51 39L56 23ZM17 12L34 9Q30 23 34 37L17 34ZM21 7L50 6L45 10H33ZM21 39L50 40L45 36H33Z',
    detail: (
      <>
        <path
          d="M8 19H17M33 19H54M74 19H96M8 27H17M33 27H54M74 27H96"
          stroke="white"
          strokeWidth="5"
        />
        <path d="M6 3H12V43H6Z" fill="#12161c" />
      </>
    ),
  },
  pickup: {
    length: 119,
    mirror: 80,
    body: 'M3 3H48L51 2H91L113 5Q122 23 113 41L91 44H51L48 43H3Z',
    glass:
      'M75 7L89 10Q93 23 89 36L75 39ZM50 8H55V38H50ZM56 4H75L73 8H56ZM56 42H75L73 38H56Z',
    detail: (
      <>
        <rect x="8" y="8" width="37" height="30" rx="2" fill="#1b2029" />
        <path
          d="M12 14H41M12 23H41M12 32H41"
          stroke="#525765"
          strokeWidth="3"
        />
        <path d="M95 10H111M95 36H111" stroke="currentColor" strokeWidth="2" />
      </>
    ),
  },
  hatchback: {
    length: 81,
    mirror: 52,
    body: 'M13 3Q2 4 2 23T13 43H51Q80 42 80 23T51 3Z',
    glass:
      'M44 7L58 10Q65 23 58 36L44 39ZM10 10Q5 23 10 36L17 34V12ZM18 5H43V9H19ZM18 41H43V37H19Z',
    detail: <rect x="18" y="10" width="26" height="26" rx="5" fill="#fff8ed" />,
  },
  truck: {
    length: 145,
    mirror: 129,
    body: 'M3 2H100V7H104V4H135Q144 4 144 16V30Q144 42 135 42H104V39H100V44H3Z',
    glass: 'M127 7H136Q140 23 136 39H127ZM109 5H125V9H109ZM109 41H125V37H109Z',
    detail: (
      <>
        <path d="M3 2H100V44H3Z" fill="#f4f5f6" />
        <path d="M7 7H96V39H7Z" stroke="#c2cbd5" strokeWidth="3" />
        <path d="M76 2H86L70 44H60ZM89 2H94L78 44H73Z" fill="currentColor" />
        <path d="M100 7H104V39H100Z" fill="#151922" />
      </>
    ),
  },
  convertible: {
    length: 92,
    mirror: 57,
    body: 'M10 4Q2 6 2 23T10 42Q44 46 79 41Q91 38 91 23T79 5Q44 0 10 4Z',
    glass: 'M25 8Q19 23 25 38H52V8ZM55 7L65 11Q69 23 65 35L55 39Z',
    detail: (
      <>
        <path d="M31 11H45V21H31ZM31 25H45V35H31Z" fill="#df9b58" />
        <path d="M33 11V21M33 25V35" stroke="#ffdaa3" strokeWidth="5" />
      </>
    ),
  },
  camper: {
    length: 111,
    mirror: 95,
    body: 'M12 2H97Q110 2 110 16V30Q110 44 97 44H12Q3 44 3 34V12Q3 2 12 2Z',
    glass:
      'M92 6H101Q107 23 101 40H92ZM7 10H13V36H7ZM16 4H88V8H16ZM16 42H88V38H16Z',
    detail: (
      <>
        <rect x="16" y="9" width="72" height="28" rx="5" fill="#fff6df" />
        <rect x="58" y="13" width="20" height="20" rx="3" fill="#487689" />
        <path
          d="M25 15V31M31 15V31M37 15V31"
          stroke="#c2bba9"
          strokeWidth="3"
        />
      </>
    ),
  },
  wagon: {
    length: 108,
    mirror: 72,
    body: 'M10 3Q3 3 3 14V32Q3 43 10 43H76L101 39Q113 23 101 7L76 3Z',
    glass:
      'M63 7L79 10Q86 23 79 36L63 39ZM9 10H17V36H9ZM18 5H62V9H18ZM18 41H62V37H18Z',
    detail: (
      <>
        <path d="M26 8V38M54 8V38" stroke="#151922" strokeWidth="4" />
        <rect x="12" y="14" width="55" height="18" rx="9" fill="#252c38" />
        <path d="M20 18H58" stroke="#667182" strokeWidth="3" />
      </>
    ),
  },
} as const

export type Paint = keyof typeof PAINTS
export type Model = keyof typeof MODELS

/** A car from above, facing right. Its headlights are on in the dark. */
export function RoadCar({
  model = 'sedan',
  paint,
  className,
  style,
}: {
  model?: Model
  paint: Paint
  className?: string
  style?: React.CSSProperties
}) {
  const beam = useId()
  const [body, trim, glass] = PAINTS[paint]
  const car = MODELS[model]
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${car.length} 46`}
      fill="none"
      color={trim}
      className={cn('overflow-visible', className)}
      style={style}
    >
      <linearGradient id={beam}>
        <stop stopColor="#fff3c4" stopOpacity=".5" />
        <stop offset="1" stopColor="#fff3c4" stopOpacity="0" />
      </linearGradient>
      <path
        className="hidden dark:inline"
        transform={`translate(${car.length - 100})`}
        d="M96 9L255-14V60L96 37Z"
        fill={`url(#${beam})`}
      />
      <path d={car.body} stroke="#000" strokeOpacity=".22" strokeWidth="7" />
      <path
        transform={`translate(${car.mirror})`}
        d="M0-1h5v5H0ZM0 42h5v5H0Z"
        fill={trim}
      />
      <path d={car.body} fill={body} />
      <path d={car.glass} fill={glass} />
      {car.detail}
      <path
        transform={`translate(${car.length - 100})`}
        d="M91 7l5 3v5l-4-3ZM91 39l5-3v-5l-4 3Z"
        fill="#fffbe6"
      />
      <path d="M4 10h3v7h-4ZM3 29h4v7h-3Z" fill="#ff3b2f" />
    </svg>
  )
}
