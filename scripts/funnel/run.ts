// Running the funnel: the command is passed in so that a test can stand in for
// Wrangler. Returns the exit code; prints the table only on success.
import { formatFunnel, funnelCommand, parseWranglerOutput } from './table.ts'

/** Runs `pnpm exec <args>` and returns its output; throws when it fails. */
export type Run = (args: string[]) => string

/** What the failed command wrote to the stream, trimmed; empty if nothing. */
function outputOf(error: unknown, stream: 'stdout' | 'stderr'): string {
  const output: unknown =
    error instanceof Error ? Reflect.get(error, stream) : undefined
  return typeof output === 'string' ? output.trim() : ''
}

/**
 * Wrangler's own message: with `--json` it is on stdout as
 * `{ "error": { "text": … } }`, and stderr has only its warnings.
 */
function wranglerError(error: unknown): string {
  try {
    const parsed = JSON.parse(outputOf(error, 'stdout')) as {
      error?: { text?: unknown }
    } | null
    const text = parsed?.error?.text
    return typeof text === 'string' ? text : ''
  } catch {
    return ''
  }
}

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
    const reason =
      wranglerError(error) ||
      outputOf(error, 'stderr') ||
      (error instanceof Error ? error.message : String(error))
    printError(`The funnel could not be read: ${reason}`)
    return 1
  }
}
