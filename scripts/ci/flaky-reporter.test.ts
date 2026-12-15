import { describe, expect, test } from 'vitest'
import { flakySummary } from './flaky-reporter.ts'

function result(outcome: 'expected' | 'flaky' | 'unexpected', title: string) {
  return {
    outcome: () => outcome,
    titlePath: () => ['', 'mobile', 'home.spec.ts', 'Home', title],
    location: { file: '/repo/e2e/home.spec.ts', line: 12, column: 3 },
    results: [],
  }
}

describe('Flaky tests in the job summary', () => {
  test('says nothing when every test passed or failed for good', () => {
    expect(
      flakySummary([result('expected', 'a'), result('unexpected', 'b')]),
    ).toBe('')
  })

  test('lists only the tests that passed on a retry', () => {
    const summary = flakySummary([
      result('expected', 'a'),
      result('flaky', 'b'),
    ])
    expect(summary.split('\n').filter((l) => l.startsWith('- '))).toEqual([
      '- `home.spec.ts:12` Home › b (mobile, run 0)',
    ])
  })
})
