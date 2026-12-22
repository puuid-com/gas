import { beforeEach, describe, expect, it } from 'vitest'
import { expectView, mapPadding, mapStore, setInView } from './map'
import type { Bounds } from '#/lib/geo'

const view: Bounds = [
  [-71.4, 46.7],
  [-71.1, 46.9],
]

beforeEach(() => {
  mapStore.setState((s) => ({ ...s, bounds: null, told: false }))
})

describe('setInView', () => {
  it('leaves the list alone when the map comes back to the same view', () => {
    setInView(view)
    const nudged: Bounds = [
      [-71.4001, 46.7001],
      [-71.1001, 46.9001],
    ]
    setInView(nudged)
    expect(mapStore.state.bounds).toBe(view)
    const moved: Bounds = [
      [-71.3, 46.7],
      [-71, 46.9],
    ]
    setInView(moved)
    expect(mapStore.state.bounds).toBe(moved)
  })

  it('has the last word on what was expected of the map', () => {
    expectView(view)
    expect(mapStore.state.bounds).toBe(view)
    // It opened as expected: nothing in the list changes.
    setInView([...view])
    expect(mapStore.state.bounds).toBe(view)
    expectView([
      [-73.8, 45.4],
      [-73.4, 45.7],
    ])
    expect(mapStore.state.bounds).toBe(view)
  })
})

describe('mapPadding', () => {
  it('never asks for more room than there is', () => {
    const { top, bottom } = mapPadding()
    expect(top + bottom).toBe(0)
  })
})
