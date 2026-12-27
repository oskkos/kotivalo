// Granting Plus: the command is passed in so that a test can stand in for
// Wrangler. Returns the exit code.
import { isoDateInFinland } from '../../src/lib/dates.ts'
import {
  failureOf,
  parseWranglerOutput,
  productionCommand,
  type Run,
} from '../wrangler.ts'
import { parseArguments, USAGE } from './arguments.ts'
import { grantSql } from './query.ts'

const DAY_MS = 24 * 60 * 60 * 1000

export function runPlusGrant(
  args: readonly string[],
  now: Date,
  run: Run,
  print: (text: string) => void,
  printError: (text: string) => void,
): number {
  const grant = parseArguments(args)
  if (!grant) {
    printError(USAGE)
    return 1
  }
  const expiresAt = new Date(now.getTime() + grant.days * DAY_MS)
  try {
    const rows = parseWranglerOutput(
      run(productionCommand(grantSql(grant.email, now, expiresAt))),
    )
    if (rows.length === 0) {
      printError(
        `Nothing was granted: no account has the address ${grant.email}, or its user has a paid subscription.`,
      )
      return 1
    }
    print(`${grant.email} has Plus until ${isoDateInFinland(expiresAt)}.`)
    return 0
  } catch (error) {
    printError(`Plus could not be granted: ${failureOf(error)}`)
    return 1
  }
}
