import { describe, expect, test } from 'vitest'
import { coveragePage } from './coverage.ts'

const counts = (total: number, covered: number) => ({ total, covered })
const file = {
  lines: counts(10, 8),
  statements: counts(10, 8),
  functions: counts(2, 1),
  branches: counts(4, 4),
}

describe('Test coverage page', () => {
  test("shows CI's table and links the HTML report", () => {
    const page = coveragePage({ total: file, '/r/src/lib/format.ts': file })
    expect(page).toContain('[full HTML report](/coverage/index.html)')
    expect(page).toContain('| **Total** | 80.0 % | 80.0 % | 50.0 % | 100.0 % |')
    expect(page).toContain('| lib | 80.0 % |')
  })

  test('says how to measure when there is no report', () => {
    expect(coveragePage(undefined)).toContain(
      'Run `pnpm test:coverage` before `pnpm docs:generate`.',
    )
  })
})
