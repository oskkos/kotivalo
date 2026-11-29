import { describe, expect, test } from 'vitest'
import { areaOf, coverageTable, type FileSummary } from './summary.ts'

function file(covered: number, total: number): FileSummary {
  const counts = { covered, total }
  return {
    lines: counts,
    statements: counts,
    functions: counts,
    branches: { covered: 0, total: 0 },
  }
}

describe('Coverage summary', () => {
  test('groups files by feature, server part or top folder', () => {
    expect(areaOf('/repo/src/features/properties/functions.ts')).toBe(
      'features/properties',
    )
    expect(areaOf('/repo/src/server/platform/limits.server.ts')).toBe(
      'server/platform',
    )
    expect(areaOf('/repo/src/lib/format.ts')).toBe('lib')
    expect(areaOf('/repo/src/routes/_authed/index.tsx')).toBe('routes')
    expect(areaOf('/repo/src/server.ts')).toBe('(src)')
  })

  test('sums the files of an area and shows the total first', () => {
    const table = coverageTable({
      total: file(3, 4),
      '/repo/src/lib/a.ts': file(1, 2),
      '/repo/src/lib/b.ts': file(2, 2),
    })
    expect(table.split('\n').slice(4)).toEqual([
      '| **Total** | 75.0 % | 75.0 % | 75.0 % | – |',
      '| lib | 75.0 % | 75.0 % | 75.0 % | – |',
      '',
    ])
  })
})
