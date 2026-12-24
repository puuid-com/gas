import type { Level } from '#/lib/price-patterns'

const SPRUCE = 'M0-74 10-49H6l10 21H10l13 23H3v12h-6v-12h-20l13-23h-6l10-21h-4Z'

/** Small stands of spruce, from the distant ridge down to the shoulder. */
const RIDGE = [
  [97, 89, 0.5],
  [114, 91, 0.7],
  [135, 90, 0.4],
  [365, 104, 0.38],
  [377, 105, 0.48],
  [396, 108, 0.35],
  [558, 117, 0.28],
  [567, 117, 0.38],
  [577, 118, 0.23],
  [870, 112, 0.4],
  [884, 111, 0.58],
  [901, 113, 0.34],
  [1135, 99, 0.42],
  [1150, 98, 0.65],
  [1166, 99, 0.48],
] as const
const ROADSIDE = [
  [12, 131, 1.55],
  [56, 136, 1.1],
  [82, 135, 0.8],
  [220, 151, 0.7],
  [244, 152, 1.08],
  [269, 152, 0.78],
  [294, 151, 0.45],
  [447, 139, 0.48],
  [465, 138, 0.77],
  [482, 138, 0.53],
  [513, 139, 0.39],
  [526, 140, 0.32],
  [806, 132, 0.25],
  [816, 133, 0.37],
  [827, 134, 0.29],
  [945, 146, 0.67],
  [967, 149, 0.94],
  [984, 149, 0.59],
  [1200, 142, 0.44],
  [1215, 141, 0.57],
  [1314, 125, 0.85],
  [1346, 122, 1.4],
  [1381, 120, 1.05],
  [1411, 122, 0.7],
] as const

function Spruces({
  at,
}: {
  at: ReadonlyArray<readonly [number, number, number]>
}) {
  return at.map(([x, y, size]) => (
    <path
      key={x}
      d={SPRUCE}
      transform={`translate(${x} ${y}) scale(${size})`}
    />
  ))
}

/** The same stretch of highway in the colours of today's price. */
export function Landscape({ mood }: { mood: Level }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 -z-20 overflow-hidden"
    >
      <Sky />
      <Highway mood={mood} />
    </div>
  )
}

/** Keep the bends in the road in view, even in the narrow trip panel. */
export function Highway({ mood }: { mood: Level }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 1440 200"
      preserveAspectRatio="none"
      className="absolute bottom-0 left-1/2 h-full max-h-32 w-full min-w-[54rem] -translate-x-1/2 md:max-h-40 lg:max-h-48"
    >
      <path
        fill={`var(--hill-${mood}-far)`}
        d="M0 30Q46 24 94 48L154 62Q213 77 276 59T386 57L453 74Q483 75 522 89Q563 101 611 92L685 76Q737 65 787 84Q821 94 851 83L946 52Q985 40 1047 60T1180 53L1270 30Q1302 22 1342 35L1440 58V200H0Z"
      />
      <g fill={`var(--hill-${mood}-near)`}>
        <path d="M0 62Q107 93 192 88T362 99Q473 113 527 111T650 119Q708 131 822 115T1018 101Q1175 94 1261 75T1440 65V200H0Z" />
        <Spruces at={RIDGE} />
      </g>
      <g fill={`var(--pine-${mood})`}>
        <path d="M0 113Q195 160 355 140T610 134L707 127Q800 124 927 141T1187 138Q1311 111 1440 103V200H0Z" />
        <Spruces at={ROADSIDE} />
      </g>
      <path
        fill="var(--asphalt)"
        d="M663 128C773 132 798 138 686 143C545 149 395 153 304 200H691C606 172 666 166 750 156C852 144 818 132 695 128Z"
      />
      <path
        fill="var(--sun)"
        opacity=".85"
        d="M678 128C771 132 807 138 691 144C548 151 423 158 348 200H337C417 157 555 150 688 144C799 139 776 132 678 128ZM687 128C822 134 822 144 742 155C640 167 590 173 658 200H671C594 173 656 166 746 155C833 143 818 133 687 128Z"
      />
      <path
        className="fill-primary"
        d="M497 200Q501 190 515 184L526 184Q514 192 513 200ZM545 174Q559 169 589 164H598Q569 170 556 174ZM621 159L664 154H671L629 159ZM696 151L725 148H731L702 151ZM748 145L763 143H768L754 145ZM771 141L777 139H780L775 141ZM772 137L762 135H765L775 137Z"
      />
    </svg>
  )
}

/** Keep the day and night sky clear of both the headline and the sign. */
function Sky() {
  return (
    <svg
      viewBox="0 0 160 110"
      className="absolute top-[calc(4rem+env(safe-area-inset-top))] right-0 w-24 fill-(--sun) md:top-auto md:right-1/2 md:bottom-16 md:w-32 md:translate-x-1/2 lg:bottom-20 lg:w-40"
    >
      <g className="dark:hidden">
        <circle cx="80" cy="55" r="39" />
        <path
          fill="white"
          opacity=".72"
          d="M0 68Q8 63 20 64Q37 47 56 62Q72 61 80 68ZM100 37Q108 32 114 33Q125 19 139 32Q153 31 160 37Z"
        />
      </g>
      <g className="hidden dark:block">
        <path d="M88 15a38 38 0 1 0 29 51A38 38 0 0 1 88 15Z" />
        <path d="m122 15 2 8 8 2-8 2-2 8-2-8-8-2 8-2ZM23 60l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" />
        <circle cx="41" cy="22" r="2" />
        <circle cx="102" cy="43" r="2" />
        <circle cx="144" cy="61" r="1.5" />
      </g>
    </svg>
  )
}
