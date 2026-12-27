import { describe, expect, test } from 'vitest'
import { parseArguments, USAGE } from './arguments.ts'
import { grantSql } from './query.ts'
import { runPlusGrant } from './run.ts'

const now = new Date('2027-01-11T12:00:00Z')

/** Runs the command with Wrangler's answer, and returns what it did. */
function grant(args: string[], answer: () => string, at = now) {
  const commands: string[][] = []
  const printed: string[] = []
  const errors: string[] = []
  const code = runPlusGrant(
    args,
    at,
    (command) => {
      commands.push(command)
      return answer()
    },
    (text) => printed.push(text),
    (text) => errors.push(text),
  )
  return { code, commands, printed, errors }
}

const answerWith = (...results: unknown[]) => JSON.stringify([{ results }])

describe('Granting Plus with a command', () => {
  test('The statement goes to production and the end is printed', () => {
    const end = new Date('2027-02-10T12:00:00Z')
    const result = grant(['annika@example.com'], () =>
      answerWith({ expires_at: end.getTime() }),
    )

    expect(result).toEqual({
      code: 0,
      commands: [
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
          grantSql('annika@example.com', now, end),
        ],
      ],
      printed: ['annika@example.com has Plus until 2027-02-10.'],
      errors: [],
    })
  })

  test("The printed date is Finland's", () => {
    const result = grant(
      ['annika@example.com'],
      () => answerWith({ expires_at: 0 }),
      new Date('2027-01-11T22:30:00Z'),
    )

    expect(result.printed).toEqual([
      'annika@example.com has Plus until 2027-02-11.',
    ])
  })

  test('A run that changed nothing says so and fails', () => {
    const result = grant(['liisa@example.com'], () => answerWith())

    expect(result.code).toBe(1)
    expect(result.printed).toEqual([])
    expect(result.errors).toEqual([
      expect.stringContaining('Nothing was granted'),
    ])
  })

  test('A failed run prints the reason and fails', () => {
    const result = grant(['annika@example.com'], () => {
      throw Object.assign(new Error('Command failed'), {
        stdout: JSON.stringify({
          error: { text: 'You are not logged in to Cloudflare' },
        }),
      })
    })

    expect(result).toMatchObject({
      code: 1,
      printed: [],
      errors: [
        'Plus could not be granted: You are not logged in to Cloudflare',
      ],
    })
  })

  test('Malformed arguments are refused', () => {
    for (const args of [
      [],
      ['annika'],
      ["annika'--@example.com"],
      ['annika@example.com', '0'],
      ['annika@example.com', '366'],
      ['annika@example.com', '1.5'],
      ['annika@example.com', '30', 'liisa@example.com'],
    ]) {
      expect(grant(args, () => answerWith())).toEqual({
        code: 1,
        commands: [],
        printed: [],
        errors: [USAGE],
      })
    }
  })

  test('The limits of the days and a plus address are accepted', () => {
    expect(parseArguments(['annika+koe@example.co.uk', '365'])).toEqual({
      email: 'annika+koe@example.co.uk',
      days: 365,
    })
    expect(parseArguments(['annika@example.com', '1'])?.days).toBe(1)
  })
})
