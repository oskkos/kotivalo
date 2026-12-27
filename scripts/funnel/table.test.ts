import { describe, expect, test } from 'vitest'
import { FUNNEL_SQL } from './query.ts'
import { runFunnel } from './run.ts'
import { formatFunnel, type FunnelRow } from './table.ts'

const december: FunnelRow = {
  month: '2026-12',
  kind: 'other',
  accounts: 4,
  named: 3,
  flat: 2,
  tenancy: 1,
  activity: 1,
  plus: 0,
  deleted: 0,
}

describe('Reading the funnel from production', () => {
  test('The command reads production', () => {
    const commands: string[][] = []
    runFunnel(
      (args) => {
        commands.push(args)
        return JSON.stringify([{ results: [] }])
      },
      () => undefined,
      () => undefined,
    )
    expect(commands).toEqual([
      [
        'wrangler',
        'd1',
        'execute',
        'kotivalo',
        '--env',
        'production',
        '--remote',
        '--json',
        '--command',
        FUNNEL_SQL,
      ],
    ])
  })

  test('The table with percentages', () => {
    const line = formatFunnel([december]).split('\n')[3] ?? ''
    expect(line.split(/\s{2,}/)).toEqual([
      '2026-12 other',
      '4',
      '3 (75 %)',
      '2 (50 %)',
      '1 (25 %)',
      '1 (25 %)',
      '0 (0 %)',
      '0',
    ])
  })

  test('A month has both rows, also without invited accounts', () => {
    const lines = formatFunnel([december, { ...december, month: '2026-10' }])
      .split('\n')
      .slice(2)
    expect(lines.map((line) => line.split(/\s{2,}/)[0])).toEqual([
      '2026-12 invited',
      '2026-12 other',
      '2026-10 invited',
      '2026-10 other',
    ])
    expect(lines[0]).toMatch(/invited\s+0\s+0 \(0 %\)/)
  })

  test('A failed run prints no table', () => {
    const printed: string[] = []
    const errors: string[] = []
    const code = runFunnel(
      () => {
        // As Wrangler fails with --json: the error on stdout, warnings on stderr.
        throw Object.assign(new Error('Command failed'), {
          stdout: JSON.stringify({
            error: { text: 'You are not logged in to Cloudflare' },
          }),
          stderr: 'WARNING Processing wrangler.jsonc configuration\n',
        })
      },
      (text) => printed.push(text),
      (text) => errors.push(text),
    )
    expect(code).toBe(1)
    expect(printed).toEqual([])
    expect(errors).toEqual([
      'The funnel could not be read: You are not logged in to Cloudflare',
    ])
  })

  test.each([
    {
      name: 'its notes',
      notes: [{ text: 'no such column: foo [code: 7500]' }, null, { text: 1 }],
      reason: 'The request failed.\nno such column: foo [code: 7500]',
    },
    { name: 'malformed notes', notes: 'none', reason: 'The request failed.' },
  ])('A refused API request with $name shows the reason', (refused) => {
    const errors: string[] = []
    runFunnel(
      () => {
        // Wrangler's APIError: a general text, the API's own errors in notes.
        throw Object.assign(new Error('Command failed'), {
          stdout: JSON.stringify({
            error: { text: 'The request failed.', notes: refused.notes },
          }),
          stderr: '',
        })
      },
      () => undefined,
      (text) => errors.push(text),
    )
    expect(errors).toEqual([`The funnel could not be read: ${refused.reason}`])
  })

  test('A failure without JSON output shows stderr', () => {
    const errors: string[] = []
    runFunnel(
      () => {
        throw Object.assign(new Error('Command failed'), {
          stdout: '',
          stderr: 'Command "wrangler" not found\n',
        })
      },
      () => undefined,
      (text) => errors.push(text),
    )
    expect(errors).toEqual([
      'The funnel could not be read: Command "wrangler" not found',
    ])
  })

  test('A run prints the table and succeeds', () => {
    const printed: string[] = []
    const code = runFunnel(
      () => JSON.stringify([{ results: [december], success: true }]),
      (text) => printed.push(text),
      () => undefined,
    )
    expect(code).toBe(0)
    expect(printed[0]).toContain('2026-12 other')
  })

  test('A month without accounts shows no percentages of nothing', () => {
    const empty = { ...december, accounts: 0, named: 0, flat: 0, deleted: 2 }
    expect(formatFunnel([empty])).toContain('0 (0 %)')
  })
})
