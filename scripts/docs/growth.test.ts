import { describe, expect, test } from 'vitest'
import { lineChart } from './chart.ts'
import { figures, growthPage, lineCount, mostFixed, partOf } from './growth.ts'

const files = [
  { path: 'src/features/rent/rent.ts', text: 'a()\nb()\n' },
  { path: 'src/features/rent/rent.test.ts', text: 'test()\n' },
  { path: 'src/routeTree.gen.ts', text: 'generated()\n' },
  { path: 'e2e/rent.spec.ts', text: 'test()\nmore()\n' },
  {
    path: 'openspec/specs/rent/spec.md',
    text: '### Requirement: Rent\n#### Scenario: Paid\n#### Scenario: Late\n',
  },
  { path: 'messages/fi.json', text: '{"$schema":"x","a":"A","b":"B"}' },
]

describe('Code and growth page', () => {
  test('sorts files into the parts of the repository', () => {
    expect(
      [
        'src/lib/dates.ts',
        'src/lib/dates.test.ts',
        'src/test/setup.ts',
        'scripts/docs/growth.test.ts',
        'migrations/0001_a.sql',
        'openspec/changes/archive/x/tasks.md',
        'openspec/specs/x/spec.md',
        'package.json',
      ].map(partOf),
    ).toEqual([
      'App (`src/`)',
      'Tests (Vitest)',
      'Tests (Vitest)',
      'Tests (Vitest)',
      'Generated files',
      'Specs, archived changes',
      'Specs',
      'Other (settings, workflows, …)',
    ])
  })

  test('counts lines with and without a newline at the end', () => {
    expect(['', 'a', 'a\n', 'a\n\n'].map(lineCount)).toEqual([0, 1, 1, 2])
  })

  test("reads a week's figures", () => {
    expect(figures('2026-12-23', files)).toEqual({
      date: '2026-12-23',
      app: 2,
      tests: 3,
      copied: 0,
      requirements: 1,
      scenarios: 2,
      messages: 2,
    })
  })

  test('lists the files fixed most, only those that still exist', () => {
    const changes = [
      { subject: 'fix(rent): a', files: ['a.ts', 'gone.ts'] },
      { subject: 'fix!: b', files: ['b.ts'] },
      { subject: 'feat: b', files: ['b.ts', 'c.ts'] },
      { subject: 'fixture: not a fix', files: ['c.ts'] },
    ]
    expect(mostFixed(changes, ['a.ts', 'b.ts', 'c.ts'])).toEqual([
      { path: 'b.ts', changes: 2, fixes: 1 },
      { path: 'a.ts', changes: 1, fixes: 1 },
    ])
  })

  test('draws a chart from zero to a round number', () => {
    const chart = lineChart(
      'Lines',
      ['2026-12-16', '2026-12-23'],
      [{ name: 'App', values: [68_726, 73_209] }],
    )
    expect(chart).toContain('x-axis ["16 Dec", "23 Dec"]')
    expect(chart).toContain('y-axis 0 --> 75000')
    expect(chart).toContain('line "App" [68726, 73209]')
  })

  test('shows the trends, the sizes and the fixes', () => {
    const page = growthPage({
      files,
      history: {
        weeks: [figures('2026-12-23', files)],
        changes: [
          { subject: 'fix: rent', files: ['src/features/rent/rent.ts'] },
        ],
      },
    })
    expect(page).toContain('| 2026-12-23 | 2 | 3 | 0.0\u00a0% |')
    expect(page).toContain('| 2026-12-23 | 1 | 2 | 2 |')
    expect(page).toContain('| features/rent | 2 | 1 |')
    expect(page).toMatch(/rent\.ts\) \| 1 \| 1 \| 2 \|/)
  })

  test('says how to get the history when Git has only a part of it', () => {
    const page = growthPage({ files, history: undefined })
    expect(page).toContain('git fetch --unshallow')
    expect(page).not.toContain('```mermaid')
    expect(page).toContain('| features/rent | 2 | 1 |')
  })
})
