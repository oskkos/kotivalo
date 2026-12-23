import { describe, expect, test } from 'vitest'
import { duplication } from './duplication.ts'

const run = (name: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${name}(${String(i)})`)
const file = (path: string, ...lines: string[]) => ({
  path,
  text: lines.join('\n'),
})

describe('Copied code', () => {
  test('counts every copy of ten lines or more, whatever the indentation', () => {
    const result = duplication([
      file('b.ts', ...run('own', 3), ...run('same', 12)),
      file('a.ts', ...run('same', 12).map((line) => `    ${line}`)),
    ])
    expect(result).toEqual({
      lines: 27,
      copied: 24,
      pairs: [{ files: ['a.ts', 'b.ts'], lines: 12 }],
    })
  })

  test('nine identical lines are not a copy', () => {
    const result = duplication([
      file('a.ts', ...run('same', 9), 'a()'),
      file('b.ts', ...run('same', 9), 'b()'),
    ])
    expect(result).toMatchObject({ lines: 20, copied: 0, pairs: [] })
  })

  test('blank lines, comments and imports are left out', () => {
    const same = run('same', 10)
    const result = duplication([
      file('a.ts', "import a from 'a'", ...same),
      file('b.ts', ...same.slice(0, 5), '', '// why', ...same.slice(5)),
    ])
    expect(result).toMatchObject({ lines: 20, copied: 20 })
  })

  test('a copy inside one file counts but makes no pair', () => {
    const result = duplication([
      file('a.ts', ...run('same', 10), 'between()', ...run('same', 10)),
    ])
    expect(result).toEqual({ lines: 21, copied: 20, pairs: [] })
  })
})
