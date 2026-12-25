// @vitest-environment node
import { expect, it } from 'vitest'
import { answerKey } from './answer-key'

const url = (minute: number, version?: string) =>
  answerKey(['today', undefined], Date.UTC(2026, 11, 25, 6, minute), version)
    .url

it('keeps answers until the next hourly check is saved', () => {
  expect(url(3)).toBe(url(59))
  expect(url(1)).not.toBe(url(3))
  const { maxAge } = answerKey(['today'], Date.UTC(2026, 11, 25, 6, 58))
  expect(maxAge).toBe(240)
})

it("never reads another version's answers", () => {
  expect(url(3, '1.0.0')).not.toBe(url(3, '1.0.1'))
})
