import { lazy } from 'react'

export const PriceChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.PriceChart })),
)
export const RegionChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.RegionChart })),
)
export const DistributionChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.DistributionChart })),
)

export const StationChart = lazy(() =>
  import('./charts').then((charts) => ({ default: charts.StationChart })),
)
