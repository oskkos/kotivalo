import { describe, expect, test } from 'vitest'
import { parseBlobs, parseChanges, weeklyPoints } from './history.ts'

const commit = (sha: string, at: string) => ({ sha, at: Date.parse(at) })

describe('The history of the repository', () => {
  test('a point a week, counted back from the newest commit', () => {
    expect(
      weeklyPoints([
        commit('d', '2026-12-23T18:00:00Z'),
        commit('c', '2026-12-16T18:00:01Z'),
        commit('b', '2026-12-10T08:00:00Z'),
        commit('a', '2026-12-08T08:00:00Z'),
      ]),
    ).toEqual([
      { date: '2026-12-09', sha: 'a' },
      // c landed a second too late for its point.
      { date: '2026-12-16', sha: 'b' },
      { date: '2026-12-23', sha: 'd' },
    ])
  })

  test('a week without commits repeats the earlier one', () => {
    expect(
      weeklyPoints([
        commit('b', '2026-12-23T18:00:00Z'),
        commit('a', '2026-12-09T08:00:00Z'),
      ]).map((point) => point.sha),
    ).toEqual(['a', 'a', 'b'])
  })

  test('no commits, no points', () => {
    expect(weeklyPoints([])).toEqual([])
  })

  test("reads the log's subjects and files", () => {
    expect(
      parseChanges(
        '\0fix(a): one\n\nsrc/a.ts\nsrc/b.ts\n\0docs: empty commit\n',
      ),
    ).toEqual([
      { subject: 'fix(a): one', files: ['src/a.ts', 'src/b.ts'] },
      { subject: 'docs: empty commit', files: [] },
    ])
  })

  test('reads contents by their size in bytes', () => {
    const output = Buffer.from('aa blob 5\nä\nb\n\nbb blob 0\n\ncc blob 1\nc\n')
    expect(parseBlobs(output).map(String)).toEqual(['ä\nb\n', '', 'c'])
  })
})
