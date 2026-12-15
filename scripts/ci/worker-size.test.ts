import { describe, expect, test } from 'vitest'
import { gzipKib, sizeSummary } from './worker-size.ts'

describe('Worker size', () => {
  test("reads the compressed size from Wrangler's output", () => {
    expect(
      gzipKib('…\nTotal Upload: 5758.68 KiB / gzip: 1211.12 KiB\nYour Worker'),
    ).toBe(1211.12)
    expect(gzipKib('Total Upload: 9.00 MiB / gzip: 2.50 MiB')).toBe(2560)
  })

  test('fails when Wrangler prints no size', () => {
    expect(() => gzipKib('--dry-run: exiting now.')).toThrow(/Total Upload/)
  })

  test('lists the ten largest modules, largest first', () => {
    const modules = Array.from({ length: 12 }, (_, i) => ({
      name: `m${String(i)}.js`,
      gzipBytes: i * 1024,
    }))
    const rows = sizeSummary(1211.12, modules)
      .split('\n')
      .filter((line) => line.startsWith('| `'))
    expect(rows).toHaveLength(10)
    expect(rows[0]).toBe('| `m11.js` | 11.0 |')
  })
})
