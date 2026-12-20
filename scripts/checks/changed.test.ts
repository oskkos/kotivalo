import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { checksFor, fileList, testsFor, TYPECHECK_ARGS } from './changed.ts'

describe('fileList', () => {
  test('joins the lists, each file once', () => {
    expect(fileList('b.ts\0a b.ts\0', '', 'b.ts\0c.ts\0')).toEqual([
      'a b.ts',
      'b.ts',
      'c.ts',
    ])
  })
})

const none = () => false

describe('testsFor', () => {
  test('finds the tests beside a changed file', () => {
    const there = new Set(['src/a.test.tsx', 'src/b.server.test.ts'])
    expect(
      testsFor(['src/a.tsx', 'src/b.server.ts', 'src/c.ts'], (file) =>
        there.has(file),
      ),
    ).toEqual(['src/a.test.tsx', 'src/b.server.test.ts'])
  })

  test('runs a changed test once, and never a Playwright spec', () => {
    expect(
      testsFor(['e2e/home.spec.ts', 'src/a.test.ts', 'src/a.ts'], () => true),
    ).toEqual(['src/a.test.ts', 'src/a.test.tsx'])
  })

  test('checks the messages and the term bank when either changes', () => {
    expect(testsFor(['i18n/terms.json', 'messages/fi.json'], none)).toEqual([
      'scripts/terms/',
      'src/messages.test.ts',
    ])
  })
})

describe('checksFor', () => {
  test('lints the changed files and checks all types', () => {
    const checks = checksFor(
      ['README.md', 'e2e/home.spec.ts', 'src/a.test.ts'],
      none,
    )
    expect(checks.map((check) => check.name)).toEqual([
      'typecheck',
      'lint',
      'test',
    ])
    expect(checks[1]?.args.slice(-2)).toEqual([
      'e2e/home.spec.ts',
      'src/a.test.ts',
    ])
  })

  test('still checks the types when only a deletion or a document changed', () => {
    expect(checksFor([], none).map((check) => check.name)).toEqual([
      'typecheck',
    ])
    expect(checksFor(['README.md'], none)).toHaveLength(1)
  })

  test('shares its build info with pnpm typecheck', () => {
    const { scripts } = JSON.parse(readFileSync('package.json', 'utf8')) as {
      scripts: Record<string, string>
    }
    expect(scripts.typecheck).toBe(TYPECHECK_ARGS.join(' '))
  })
})
