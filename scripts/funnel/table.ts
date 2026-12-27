// The funnel's command and table (openspec: funnel, "Reading the funnel from
// production"). Pure: `scripts/funnel.ts` runs the command and prints this.
import { FUNNEL_SQL } from './query.ts'

/** One row of the query's result: counts for a month and a kind of account. */
export interface FunnelRow {
  month: string
  kind: 'invited' | 'other'
  accounts: number
  named: number
  flat: number
  tenancy: number
  activity: number
  plus: number
  deleted: number
}

/** The arguments to `pnpm exec`: the query against the production database. */
export function funnelCommand(): string[] {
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
    FUNNEL_SQL,
  ]
}

const HEADERS = [
  'Month',
  'Accounts',
  'Named',
  'Flat',
  'Tenancy',
  'Payment or entry',
  'Plus',
  'Deleted',
] as const

/** `3 (75 %)`: a count and its share of the row's accounts. */
function withShare(count: number, accounts: number): string {
  const share = accounts === 0 ? 0 : Math.round((count / accounts) * 100)
  return `${String(count)} (${String(share)} %)`
}

/**
 * Both rows of every month, in the query's order: it returns no row for a kind
 * without accounts, which counts as zeros.
 */
function bothKinds(rows: readonly FunnelRow[]): FunnelRow[] {
  const months = [...new Set(rows.map((row) => row.month))]
  return months.flatMap((month) =>
    (['invited', 'other'] as const).map(
      (kind) =>
        rows.find((row) => row.month === month && row.kind === kind) ?? {
          month,
          kind,
          accounts: 0,
          named: 0,
          flat: 0,
          tenancy: 0,
          activity: 0,
          plus: 0,
          deleted: 0,
        },
    ),
  )
}

/** The table of the rows, newest month first, as monospaced text. */
export function formatFunnel(rows: readonly FunnelRow[]): string {
  const cells = bothKinds(rows).map((row) => [
    `${row.month} ${row.kind}`,
    String(row.accounts),
    withShare(row.named, row.accounts),
    withShare(row.flat, row.accounts),
    withShare(row.tenancy, row.accounts),
    withShare(row.activity, row.accounts),
    withShare(row.plus, row.accounts),
    String(row.deleted),
  ])
  const table = [[...HEADERS], ...cells]
  const widths = HEADERS.map((_, column) =>
    Math.max(...table.map((line) => line[column]?.length ?? 0)),
  )
  const line = (values: string[]) =>
    values
      .map((value, column) => value.padEnd(widths[column] ?? 0))
      .join('  ')
      .trimEnd()
  return [
    line(table[0] ?? []),
    line(widths.map((width) => '-'.repeat(width))),
    ...cells.map(line),
  ].join('\n')
}

/** The rows in Wrangler's `--json` output, or an error that says what it was. */
export function parseWranglerOutput(output: string): FunnelRow[] {
  const parsed: unknown = JSON.parse(output)
  const first: unknown = Array.isArray(parsed) ? parsed[0] : undefined
  const results =
    typeof first === 'object' && first !== null && 'results' in first
      ? first.results
      : undefined
  if (!Array.isArray(results)) {
    throw new Error("Wrangler's output has no results")
  }
  return results as FunnelRow[]
}
