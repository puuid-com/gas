import { lazy } from 'react'

export const RangeChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.RangeChart })),
)
export const WeekChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.WeekChart })),
)
export const GapChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.GapChart })),
)
export const DistributionChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.DistributionChart })),
)
export const MovesChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.MovesChart })),
)
export const HourChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.HourChart })),
)
export const SlideChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.SlideChart })),
)
export const SpreadChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.SpreadChart })),
)
