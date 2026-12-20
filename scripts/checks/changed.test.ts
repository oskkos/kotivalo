import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { checksFor, fileList, TYPECHECK_ARGS } from './changed.ts'

describe('fileList', () => {
  test('joins the lists, each file once', () => {
    expect(fileList('b.ts\0a b.ts\0', '', 'b.ts\0c.ts\0')).toEqual([
      'a b.ts',
      'b.ts',
      'c.ts',
    ])
  })
})

describe('checksFor', () => {
  test('lints and tests the code files, and checks all types', () => {
    const checks = checksFor(['src/a.tsx', 'README.md', 'messages/fi.json'])
    expect(checks.map((check) => check.name)).toEqual([
      'typecheck',
      'lint',
      'test',
    ])
    for (const check of checks.slice(1)) {
      expect(check.args.slice(-2)).toEqual(['src/a.tsx', 'messages/fi.json'])
    }
  })

  test('still checks the types when only a deletion or a document changed', () => {
    expect(checksFor([]).map((check) => check.name)).toEqual(['typecheck'])
    expect(checksFor(['README.md'])).toHaveLength(1)
  })

  test('shares its build info with pnpm typecheck', () => {
    const { scripts } = JSON.parse(readFileSync('package.json', 'utf8')) as {
      scripts: Record<string, string>
    }
    expect(scripts.typecheck).toBe(TYPECHECK_ARGS.join(' '))
  })
})
