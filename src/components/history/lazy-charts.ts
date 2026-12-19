import { lazy } from 'react'

export const TrendChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.TrendChart })),
)
export const GapChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.GapChart })),
)
export const SpreadChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.SpreadChart })),
)
