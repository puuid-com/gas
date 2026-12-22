export type XY = readonly [x: number, y: number]

const at = ([x, y]: XY) => `${x.toFixed(2)} ${y.toFixed(2)}`

/**
 * A line through every point, rounded at the corners. It never rises above or
 * dips below the prices it joins (a monotone cubic, like d3's curveMonotoneX).
 */
export function curve(points: ReadonlyArray<XY>) {
  if (!points.length) return ''
  if (points.length < 3) return `M${points.map(at).join('L')}`
  const steps = points.slice(1).map(([x, y], i) => {
    const [fromX, fromY] = points[i]
    return { width: x - fromX, slope: (y - fromY) / (x - fromX) }
  })
  const tangents = points.map((_, i) => {
    if (i === 0) return steps[0].slope
    if (i === steps.length) return steps[i - 1].slope
    const [a, b] = [steps[i - 1], steps[i]]
    if (a.slope * b.slope <= 0) return 0
    const between =
      (a.slope * b.width + b.slope * a.width) / (a.width + b.width)
    return (
      2 *
      Math.sign(a.slope) *
      Math.min(Math.abs(a.slope), Math.abs(b.slope), Math.abs(between) / 2)
    )
  })
  return steps.reduce(
    (path, { width }, i) => {
      const [from, to] = [points[i], points[i + 1]]
      const third = width / 3
      const leave: XY = [from[0] + third, from[1] + tangents[i] * third]
      const arrive: XY = [to[0] - third, to[1] - tangents[i + 1] * third]
      return `${path}C${at(leave)} ${at(arrive)} ${at(to)}`
    },
    `M${at(points[0])}`,
  )
}

/** A price stays put until the next one, so its line is made of steps. */
export const steps = (points: ReadonlyArray<XY>) =>
  points
    .map(([x, y], i) =>
      i ? `H${x.toFixed(2)}V${y.toFixed(2)}` : `M${at([x, y])}`,
    )
    .join('')

/** The space between two lines over the same x. */
export const band = (top: ReadonlyArray<XY>, bottom: ReadonlyArray<XY>) =>
  top.length ? `${curve(top)}L${curve([...bottom].reverse()).slice(1)}Z` : ''

/** Runs of neighbouring values, so a line breaks where there are none. */
export function runs<T>(values: ReadonlyArray<T | null>) {
  const found: Array<Array<T>> = []
  let open = false
  for (const value of values) {
    if (value == null) open = false
    else if (open) found[found.length - 1].push(value)
    else {
      found.push([value])
      open = true
    }
  }
  return found
}
