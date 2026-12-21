// What the monitor does with its check results (README, "Alerts"): one
// GitHub issue labelled `alert` per kind of failure, found by the marker
// `<!-- alert:<kind> -->` in its body, never by its title. Pure: the
// entry, scripts/monitor.ts, applies the actions.
//
// The repository is public, so an issue holds only check names, Worker and
// event names, counts, statuses, dump keys, times and dashboard links,
// never anything a response said in its own words.
import {
  formatTime,
  JOBS,
  type AlertKind,
  type CheckName,
  type CheckResult,
  type Table,
} from './checks.ts'

export type IssueKind = AlertKind | `cannot-check:${CheckName}`

export interface OpenIssue {
  number: number
  body: string
}

export type Action =
  | { type: 'open'; kind: IssueKind; title: string; body: string }
  | {
      type: 'update'
      kind: IssueKind
      number: number
      title: string
      body: string
    }
  | { type: 'close'; kind: IssueKind; number: number; comment: string }

export interface Decision {
  actions: Action[]
  /** True when something new needs attention, so GitHub emails. */
  failed: boolean
}

const SIMULATED: readonly AlertKind[] = [
  'site',
  'errors',
  'database-backup',
  ...JOBS.map((job) => job.kind),
]

export function isSimulatable(value: string): value is AlertKind {
  return (SIMULATED as readonly string[]).includes(value)
}

/**
 * The `simulate` input of a run by hand: that check's result becomes a
 * failure marked as simulated, whatever it was; the rest stay as they are.
 */
export function simulate(
  results: readonly CheckResult[],
  kind: AlertKind,
): CheckResult[] {
  const check = results.find((r) =>
    r.status === 'unknown' ? r.kinds.includes(kind) : r.kind === kind,
  )?.check
  if (!check) {
    throw new Error(`No check answers for ${kind}`)
  }
  const simulated: CheckResult = {
    check,
    kind,
    status: 'fail',
    simulated: true,
    table: { columns: ['Simulated'], rows: [[kind]] },
  }
  return results.flatMap((r): CheckResult[] => {
    if (r.status !== 'unknown') {
      if (r.kind !== kind) {
        return [r]
      }
      return [{ ...simulated, table: r.table }]
    }
    if (!r.kinds.includes(kind)) {
      return [r]
    }
    // The rest of an unknown check stays unknown.
    const rest = r.kinds.filter((k) => k !== kind)
    return [simulated, ...(rest.length > 0 ? [{ ...r, kinds: rest }] : [])]
  })
}

/**
 * The errors issue's body stays far below GitHub's 65,536 characters: at
 * most this many pairs are remembered (the latest), each cell this long.
 */
export const SEEN_LIMIT = 200
export const CELL_LIMIT = 100

const MARKER = /<!-- alert:([a-z:-]+) -->/
const SEEN = /<!-- seen: (\[.*?\]) -->/

export function markerOf(body: string): string | undefined {
  return MARKER.exec(body)?.[1]
}

/** Worker and event pairs an open errors issue has listed. */
function seenPairs(body: string): string[] {
  const match = SEEN.exec(body)
  if (!match) {
    return []
  }
  try {
    const parsed: unknown = JSON.parse(match[1])
    return Array.isArray(parsed)
      ? parsed.filter((p) => typeof p === 'string')
      : []
  } catch {
    return []
  }
}

/**
 * A table cell from a check: only names, counts, statuses and times, so
 * anything else is replaced, and Markdown can't turn it into a mention or
 * a link. Cut to `CELL_LIMIT` characters.
 */
function cell(text: string) {
  return text.slice(0, CELL_LIMIT).replace(/[^\w .:/()-]/g, '?')
}

function renderTable(table: Table) {
  return [
    `| ${table.columns.map(cell).join(' | ')} |`,
    `|${table.columns.map(() => ' --- |').join('')}`,
    ...table.rows.map((row) => `| ${row.map(cell).join(' | ')} |`),
  ].join('\n')
}

const CHECK_NAMES: Record<CheckName, string> = {
  site: 'the site',
  errors: 'the errors',
  jobs: 'the scheduled jobs',
  'database-backup': 'the database backup',
}

const dashboardIssues = (worker: string) =>
  `https://dash.cloudflare.com/?to=/:account/workers/services/view/${encodeURIComponent(worker)}/production/observability/issues`

function titleOf(kind: IssueKind) {
  if (kind.startsWith('cannot-check:')) {
    return `Alert: the monitor cannot check ${CHECK_NAMES[kind.slice('cannot-check:'.length) as CheckName]}`
  }
  const job = JOBS.find((j) => j.kind === kind)
  if (job) {
    return `Alert: ${job.name.toLowerCase()} has not run`
  }
  switch (kind) {
    case 'site':
      return 'Alert: the site is down'
    case 'errors':
      return 'Alert: errors in production'
    default:
      return 'Alert: the database backup is missing'
  }
}

function explanation(result: CheckResult & { status: 'fail' }) {
  const job = JOBS.find((j) => j.kind === result.kind)
  if (job) {
    return [
      `The ${job.name.toLowerCase()} has not written \`${job.event}\` in ${String(job.windowHours)} hours.`,
      'If several jobs are missing at once, check first that Workers Logs is still taking lines: the free plan stops at its daily allowance until 00:00 UTC.',
    ]
  }
  switch (result.kind) {
    case 'site':
      return [
        'These pages of https://kotivalo.app did not answer 200, twice, 30 seconds apart.',
      ]
    case 'errors': {
      const workers = [...new Set(result.table.rows.map((row) => row[0]))]
      return [
        '`error` lines and failed invocations in the last 24 hours, per Worker and event. The details are in the dashboard:',
        workers
          .map((w) => `- [${cell(w)}: Issues](${dashboardIssues(w)})`)
          .join('\n'),
        'The issue closes after 24 hours without an error.',
      ]
    }
    default:
      return [
        'The newest dump `d1/<date>.sql` in `kotivalo-backups` must be under 26 hours old and not empty (README, "Backups and restore").',
      ]
  }
}

function renderBody(
  kind: IssueKind,
  sections: string[],
  now: Date,
  seen?: readonly string[],
) {
  return [
    `<!-- alert:${kind} -->`,
    ...(seen ? [`<!-- seen: ${JSON.stringify(seen.map(cell))} -->`] : []),
    ...sections,
    `Last checked: ${formatTime(now)}. The monitor (\`.github/workflows/monitor.yml\`, README "Alerts") updates this issue every hour and closes it when the check passes.`,
  ].join('\n\n')
}

function failureBody(
  result: CheckResult & { status: 'fail' },
  now: Date,
  seen?: readonly string[],
) {
  return renderBody(
    result.kind,
    [
      ...(result.simulated
        ? [
            `**Simulated** by hand (\`simulate: ${result.kind}\`): the check itself was not failing. The next run without the input closes this issue.`,
          ]
        : []),
      ...explanation(result),
      renderTable(result.table),
    ],
    now,
    seen,
  )
}

function cannotCheckBody(
  result: CheckResult & { status: 'unknown' },
  now: Date,
) {
  return renderBody(
    `cannot-check:${result.check}`,
    [
      `The monitor got no answer it could trust for ${CHECK_NAMES[result.check]}: **${cell(result.reason)}**. Until it does, an alert of that check stays as it was.`,
      'A 401 or 403 is the token `MONITOR_CLOUDFLARE_TOKEN` (expired, or without its permissions: README, "Alerts"); a 429 or 5xx is the Cloudflare API; a bot check is the zone\'s security rules stopping GitHub\'s runners.',
    ],
    now,
  )
}

const pairOf = (row: readonly string[]) => `${row[0]} ${row[1]}`

export function decide(
  results: readonly CheckResult[],
  open: readonly OpenIssue[],
  now: Date,
): Decision {
  const issues = new Map<string, OpenIssue>()
  for (const issue of open) {
    const kind = markerOf(issue.body)
    if (kind && !issues.has(kind)) {
      issues.set(kind, issue)
    }
  }
  const actions: Action[] = []
  let failed = false

  const raise = (kind: IssueKind, body: string, isNew = false) => {
    const issue = issues.get(kind)
    if (issue) {
      actions.push({
        type: 'update',
        kind,
        number: issue.number,
        title: titleOf(kind),
        body,
      })
      failed ||= isNew
    } else {
      actions.push({ type: 'open', kind, title: titleOf(kind), body })
      failed = true
    }
  }
  const recover = (kind: IssueKind) => {
    const issue = issues.get(kind)
    if (issue) {
      actions.push({
        type: 'close',
        kind,
        number: issue.number,
        comment: `Recovered: the check passed at ${formatTime(now)}.`,
      })
    }
  }

  const unknownChecks = new Set<CheckName>()
  for (const result of results) {
    if (result.status === 'unknown') {
      unknownChecks.add(result.check)
      raise(`cannot-check:${result.check}`, cannotCheckBody(result, now))
      continue
    }
    if (result.status === 'pass') {
      recover(result.kind)
      continue
    }
    if (result.kind === 'errors') {
      const before = seenPairs(issues.get('errors')?.body ?? '')
      const added = result.table.rows
        .map(pairOf)
        .filter((pair) => !before.includes(cell(pair)))
      const seen = [...before, ...added.map(cell)].slice(-SEEN_LIMIT)
      raise('errors', failureBody(result, now, seen), added.length > 0)
    } else {
      raise(result.kind, failureBody(result, now))
    }
  }
  // A check that answered closes its cannot-check issue.
  const answered = new Set(
    results.filter((r) => r.status !== 'unknown').map((r) => r.check),
  )
  for (const check of answered) {
    if (!unknownChecks.has(check)) {
      recover(`cannot-check:${check}`)
    }
  }
  return { actions, failed }
}
