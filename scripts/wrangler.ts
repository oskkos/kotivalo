// Running a statement against the production database through Wrangler, for
// the operator's scripts (`pnpm funnel`, `pnpm plus:grant`). The command is
// passed in so that a test can stand in for Wrangler.
import { execFileSync } from 'node:child_process'

/** Runs `pnpm exec <args>` and returns its output; throws when it fails. */
export type Run = (args: string[]) => string

/** Runs the command for real, without a shell. */
export const runWithPnpm: Run = (args) =>
  execFileSync('pnpm', ['exec', ...args], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  })

/** The arguments to `pnpm exec`: the statement against production. */
export function productionCommand(sql: string): string[] {
  return [
    'wrangler',
    'd1',
    'execute',
    'kotivalo',
    '--env',
    'production',
    '--remote',
    '--json',
    '--command',
    sql,
  ]
}

/** The rows in Wrangler's `--json` output, or an error that says what it was. */
export function parseWranglerOutput(output: string): unknown[] {
  const parsed: unknown = JSON.parse(output)
  const first: unknown = Array.isArray(parsed) ? parsed[0] : undefined
  const results =
    typeof first === 'object' && first !== null && 'results' in first
      ? first.results
      : undefined
  if (!Array.isArray(results)) {
    throw new Error("Wrangler's output has no results")
  }
  return results
}

/** What the failed command wrote to the stream, trimmed; empty if nothing. */
function outputOf(error: unknown, stream: 'stdout' | 'stderr'): string {
  const output: unknown =
    error instanceof Error ? Reflect.get(error, stream) : undefined
  return typeof output === 'string' ? output.trim() : ''
}

/** The `text` of Wrangler's error or of one of its notes; empty if none. */
function textOf(part: unknown): string {
  const text = (part as { text?: unknown } | null | undefined)?.text
  return typeof text === 'string' ? text : ''
}

/**
 * Wrangler's own message: with `--json` it is on stdout as
 * `{ "error": { "text": …, "notes": [{ "text": … }] } }`, and stderr has only
 * its warnings. When the Cloudflare API refuses the request, the text is
 * general and the notes have the reason.
 */
function wranglerError(error: unknown): string {
  try {
    const parsed = JSON.parse(outputOf(error, 'stdout')) as {
      error?: { notes?: unknown } | null
    } | null
    const rawNotes = parsed?.error?.notes
    const notes: unknown[] = Array.isArray(rawNotes) ? rawNotes : []
    return [parsed?.error, ...notes]
      .map(textOf)
      .filter((text) => text !== '')
      .join('\n')
  } catch {
    return ''
  }
}

/** Why the command failed, in the words of whichever part says it best. */
export function failureOf(error: unknown): string {
  return (
    wranglerError(error) ||
    outputOf(error, 'stderr') ||
    (error instanceof Error ? error.message : String(error))
  )
}
