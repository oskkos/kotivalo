// Running the funnel: the command is passed in so that a test can stand in for
// Wrangler. Returns the exit code; prints the table only on success.
import { formatFunnel, funnelCommand, parseWranglerOutput } from './table.ts'

/** Runs `pnpm exec <args>` and returns its output; throws when it fails. */
export type Run = (args: string[]) => string

export function runFunnel(
  run: Run,
  print: (text: string) => void,
  printError: (text: string) => void,
): number {
  try {
    const table = formatFunnel(parseWranglerOutput(run(funnelCommand())))
    print(table)
    return 0
  } catch (error) {
    const stderr =
      error instanceof Error && 'stderr' in error ? String(error.stderr) : ''
    const reason =
      stderr.trim() || (error instanceof Error ? error.message : String(error))
    printError(`The funnel could not be read: ${reason}`)
    return 1
  }
}
