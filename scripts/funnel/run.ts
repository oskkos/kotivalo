// Running the funnel: the command is passed in so that a test can stand in for
// Wrangler. Returns the exit code; prints the table only on success.
import {
  failureOf,
  parseWranglerOutput,
  productionCommand,
  type Run,
} from '../wrangler.ts'
import { FUNNEL_SQL } from './query.ts'
import { formatFunnel, type FunnelRow } from './table.ts'

export function runFunnel(
  run: Run,
  print: (text: string) => void,
  printError: (text: string) => void,
): number {
  try {
    const table = formatFunnel(
      parseWranglerOutput(run(productionCommand(FUNNEL_SQL))) as FunnelRow[],
    )
    print(table)
    return 0
  } catch (error) {
    printError(`The funnel could not be read: ${failureOf(error)}`)
    return 1
  }
}
