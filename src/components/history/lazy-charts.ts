import { lazy } from 'react'

export const TrendChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.TrendChart })),
)
export const StepChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.StepChart })),
)
export const GapChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.GapChart })),
)
export const SpreadChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.SpreadChart })),
)
