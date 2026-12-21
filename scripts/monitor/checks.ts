// The production monitor's checks (README, "Alerts"): each asks one thing of
// production from outside Cloudflare and answers pass, fail or unknown.
// Unknown means the check got no answer it could trust; it never counts as
// a pass or a failure of what it checks. scripts/monitor.ts runs them,
// decide.ts turns the results into alert issues.
//
// What the Workers Observability query API answers (checked against
// production with `telemetry/keys` and `telemetry/query`, 2026-12-21):
// - Our JSON lines are `$metadata.type` `cf-worker`, with their own fields
//   as top-level keys (`event`); the console method is `$metadata.level`.
// - An invocation is `$metadata.type` `cf-worker-event`, with
//   `$workers.outcome`; it has no `event`.
// - Cloudflare's own security events (vulnerability scans) are `error`
//   level too, `$metadata.type` `security`, so the type filter matters.
// - A row without a value for a group-by key is left out of the counts, so
//   lines without `event` are counted from a query grouped by Worker alone.
// - The browser's lines (`/api/log`) are `kotivalo` lines too, with the
//   field `source` `client`; the server's lines have no `source`. Anyone can
//   send them, so their event names are chosen by whoever sends them:
//   `source` `is_null` (no `value`) keeps the server's lines, while `neq`
//   `client` drops every line without `source` and so matches nothing.
// - A `calculations` response holds `aggregates` (groups and a count) and
//   `series` (per time bucket, with `lastSeen` as `YYYY-MM-DD HH:MM:SS.mmm`
//   in UTC). No log line reaches the monitor.

import { createHash, createHmac } from 'node:crypto'

export const SITE_ORIGIN = 'https://kotivalo.app'
export const SITE_PATHS = ['/', '/sign-in'] as const
export const SITE_RETRY_MS = 30_000
/** One retry of a Cloudflare API request after this wait. */
export const API_RETRY_MS = 5_000
const REQUEST_TIMEOUT_MS = 20_000

export const WORKERS = ['kotivalo', 'kotivalo-backup'] as const
export const ERROR_WINDOW_HOURS = 24
export const NO_EVENT = '(no event)'
/**
 * The browser's own error events, named in the errors issue. Every other
 * browser event is counted in one row, so a name an outsider sent to
 * `/api/log` never reaches the public issue.
 */
export const BROWSER_ERRORS = [
  'app.uncaught_error',
  'app.unhandled_rejection',
  'app.render_error',
] as const
export const BROWSER_OTHER = '(browser: other event)'

export const BACKUP_BUCKET = 'kotivalo-backups'
export const DUMP_PREFIX = 'd1/'
export const DUMP_MAX_AGE_HOURS = 26

export type JobKind =
  'job:cleanup' | 'job:reminders' | 'job:push-reminders' | 'job:file-backup'

/**
 * Each scheduled job's completion line, the Worker whose scheduled run
 * writes it, and the window it must appear in.
 */
export const JOBS: readonly {
  kind: JobKind
  name: string
  worker: (typeof WORKERS)[number]
  event: string
  windowHours: number
}[] = [
  {
    kind: 'job:cleanup',
    name: 'Daily cleanup',
    worker: 'kotivalo',
    event: 'privacy.expired_data_deleted',
    windowHours: 26,
  },
  {
    kind: 'job:reminders',
    name: 'Email reminders',
    worker: 'kotivalo',
    event: 'reminders.run_completed',
    windowHours: 26,
  },
  {
    kind: 'job:push-reminders',
    name: 'Push reminders',
    worker: 'kotivalo',
    event: 'reminders.push_run_completed',
    windowHours: 26,
  },
  {
    kind: 'job:file-backup',
    name: 'File backup',
    worker: 'kotivalo-backup',
    event: 'backup.files_backed_up',
    windowHours: 3,
  },
]

export type AlertKind = 'site' | 'errors' | 'database-backup' | JobKind

/** A check that can fail to run as a whole; `cannot-check:<check>`. */
export type CheckName = 'site' | 'errors' | 'jobs' | 'database-backup'

export interface Table {
  columns: readonly string[]
  rows: readonly (readonly string[])[]
}

interface Answer {
  check: CheckName
  kind: AlertKind
  /** What was found; on a pass, what the check saw. */
  table: Table
  simulated?: true
}

export type CheckResult =
  | (Answer & { status: 'pass' })
  | (Answer & { status: 'fail' })
  | {
      check: CheckName
      /** The alerts this check answers for, left as they are. */
      kinds: readonly AlertKind[]
      status: 'unknown'
      /** A status, `no response`, `bot check` or `unexpected response`. */
      reason: string
    }

export interface CloudflareDeps {
  fetch: typeof fetch
  sleep: (ms: number) => Promise<void>
  now: Date
  accountId: string
  token: string
}

const HOUR = 3_600_000

class Unknown extends Error {
  readonly reason: string
  constructor(reason: string) {
    super(reason)
    this.reason = reason
  }
}

function unknown(
  check: CheckName,
  kinds: readonly AlertKind[],
  error: unknown,
): CheckResult {
  if (error instanceof Unknown) {
    return { check, kinds, status: 'unknown', reason: error.reason }
  }
  throw error
}

/** UTC, to the minute: `2026-12-22 05:00 UTC`. */
export function formatTime(time: Date) {
  return `${time.toISOString().slice(0, 16).replace('T', ' ')} UTC`
}

// The site

async function requestPage(request: typeof fetch, path: string) {
  try {
    const response = await request(new URL(path, SITE_ORIGIN), {
      redirect: 'manual',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    await response.body?.cancel()
    return {
      path,
      status: response.status,
      botCheck: response.headers.get('cf-mitigated') === 'challenge',
    }
  } catch {
    return { path, status: undefined, botCheck: false }
  }
}

/**
 * Both pages answer 200, or they get one more try after 30 s. A second
 * failure is the site being down; a bot check is a check that cannot run,
 * unless the other page is down.
 */
export async function checkSite(
  request: typeof fetch,
  sleep: (ms: number) => Promise<void>,
): Promise<CheckResult> {
  const round = () =>
    Promise.all(SITE_PATHS.map((path) => requestPage(request, path)))
  let pages = await round()
  if (pages.every((page) => page.status === 200)) {
    return pass('site', 'site', pageTable(pages))
  }
  await sleep(SITE_RETRY_MS)
  pages = await round()
  if (pages.every((page) => page.status === 200)) {
    return pass('site', 'site', pageTable(pages))
  }
  // A bot check on one page does not hide the other page being down.
  const down = pages.filter((page) => page.status !== 200 && !page.botCheck)
  if (down.length === 0) {
    return {
      check: 'site',
      kinds: ['site'],
      status: 'unknown',
      reason: 'bot check',
    }
  }
  return { check: 'site', kind: 'site', status: 'fail', table: pageTable(down) }
}

function pageTable(
  pages: readonly { path: string; status: number | undefined }[],
): Table {
  return {
    columns: ['Page', 'Status'],
    rows: pages.map((page) => [
      page.path,
      page.status === undefined ? 'no response' : String(page.status),
    ]),
  }
}

function pass(check: CheckName, kind: AlertKind, table: Table): CheckResult {
  return { check, kind, status: 'pass', table }
}

// The Cloudflare API

const RETRIED = (status: number) =>
  status === 401 || status === 403 || status === 429 || status >= 500

/**
 * One request, retried once. Only the status of a refused request is kept,
 * never its body. `init` is built per attempt (a signed request is signed
 * again).
 */
async function send(
  deps: CloudflareDeps,
  url: string,
  init: () => RequestInit,
): Promise<Response> {
  let reason = 'no response'
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) {
      await deps.sleep(API_RETRY_MS)
    }
    let response: Response
    try {
      response = await deps.fetch(url, {
        ...init(),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      })
    } catch {
      reason = 'no response'
      continue
    }
    if (response.ok) {
      return response
    }
    await response.body?.cancel()
    reason = `status ${String(response.status)}`
    if (!RETRIED(response.status)) {
      break
    }
  }
  throw new Unknown(reason)
}

/** One Cloudflare API request (`/accounts/<id><path>`), retried once. */
async function cloudflare(
  deps: CloudflareDeps,
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<unknown> {
  const response = await send(
    deps,
    `https://api.cloudflare.com/client/v4/accounts/${deps.accountId}${path}`,
    () => ({
      method: init.method ?? 'GET',
      headers: {
        authorization: `Bearer ${deps.token}`,
        ...(init.body === undefined
          ? {}
          : { 'content-type': 'application/json' }),
      },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    }),
  )
  const body = (await response.json().catch(() => undefined)) as
    { success?: boolean; result?: unknown } | undefined
  if (body?.success !== true) {
    throw new Unknown('unexpected response')
  }
  return body
}

type Filter =
  | { key: string; operation: 'eq' | 'neq'; type: 'string'; value: string }
  | { key: string; operation: 'is_null'; type: 'string' }
  | { kind: 'group'; filterCombination: 'and' | 'or'; filters: Filter[] }

const eq = (key: string, value: string): Filter => ({
  key,
  operation: 'eq',
  type: 'string',
  value,
})
const neq = (key: string, value: string): Filter => ({
  key,
  operation: 'neq',
  type: 'string',
  value,
})
const anyOf = (key: string, values: readonly string[]): Filter => ({
  kind: 'group',
  filterCombination: 'or',
  filters: values.map((value) => eq(key, value)),
})
/** The server's own lines: the browser's have `source` `client`. */
const fromServer: Filter = {
  key: 'source',
  operation: 'is_null',
  type: 'string',
}
const fromBrowser = eq('source', 'client')
const ourWorkers: Filter = {
  kind: 'group',
  filterCombination: 'or',
  filters: WORKERS.map((worker) => eq('$workers.scriptName', worker)),
}

interface Aggregate {
  groups: { key: string; value: string | number | boolean }[]
  count: number
}
interface SeriesPoint {
  groups: { key: string; value: string | number | boolean }[]
  lastSeen?: string
}

/** A `count` grouped by `groupBy`, in the `calculations` view only. */
async function countBy(
  deps: CloudflareDeps,
  hours: number,
  groupBy: readonly string[],
  filters: Filter[],
) {
  const to = deps.now.getTime()
  const body = await cloudflare(
    deps,
    '/workers/observability/telemetry/query',
    {
      method: 'POST',
      body: {
        queryId: 'kotivalo-monitor',
        timeframe: { from: to - hours * HOUR, to },
        view: 'calculations',
        limit: 100,
        parameters: {
          calculations: [{ operator: 'count' }],
          groupBys: groupBy.map((value) => ({ type: 'string', value })),
          filterCombination: 'and',
          filters,
        },
      },
    },
  )
  const calculation = (
    body as {
      result?: {
        calculations?: {
          aggregates?: Aggregate[]
          series?: { data?: SeriesPoint[] }[]
        }[]
      }
    }
  ).result?.calculations?.[0]
  // Nothing matched is an empty `aggregates`, not a missing calculation.
  if (!calculation || !Array.isArray(calculation.aggregates)) {
    throw new Unknown('unexpected response')
  }
  const keyOf = (groups: Aggregate['groups']) =>
    groupBy.map((key) => String(groups.find((g) => g.key === key)?.value ?? ''))
  return {
    aggregates: calculation.aggregates.map((aggregate) => ({
      keys: keyOf(aggregate.groups),
      count: aggregate.count,
    })),
    series: (calculation.series ?? []).flatMap((bucket) =>
      (bucket.data ?? []).map((point) => ({
        keys: keyOf(point.groups),
        lastSeen: point.lastSeen,
      })),
    ),
  }
}

// Errors

/**
 * The server's `error` lines per Worker and event, the browser's per event
 * in `BROWSER_ERRORS` and the rest of them as `BROWSER_OTHER`, and failed
 * invocations per Worker and outcome (not `ok`, not `canceled`), in the
 * last 24 hours.
 */
export async function checkErrors(deps: CloudflareDeps): Promise<CheckResult> {
  try {
    const errorLines = [
      ourWorkers,
      eq('$metadata.type', 'cf-worker'),
      eq('$metadata.level', 'error'),
    ]
    const serverLines = [...errorLines, fromServer]
    const browserLines = [...errorLines, fromBrowser]
    const [byEvent, byWorker, invocations, browserByEvent, browserByWorker] =
      await Promise.all([
        countBy(
          deps,
          ERROR_WINDOW_HOURS,
          ['$workers.scriptName', 'event'],
          serverLines,
        ),
        countBy(deps, ERROR_WINDOW_HOURS, ['$workers.scriptName'], serverLines),
        countBy(
          deps,
          ERROR_WINDOW_HOURS,
          ['$workers.scriptName', '$workers.outcome'],
          [
            ourWorkers,
            eq('$metadata.type', 'cf-worker-event'),
            neq('$workers.outcome', 'ok'),
            neq('$workers.outcome', 'canceled'),
          ],
        ),
        countBy(
          deps,
          ERROR_WINDOW_HOURS,
          ['$workers.scriptName', 'event'],
          [...browserLines, anyOf('event', BROWSER_ERRORS)],
        ),
        countBy(
          deps,
          ERROR_WINDOW_HOURS,
          ['$workers.scriptName'],
          browserLines,
        ),
      ])
    const named = browserByEvent.aggregates.filter((a) =>
      (BROWSER_ERRORS as readonly string[]).includes(a.keys[1]),
    )
    const rows: [string, string, number][] = []
    for (const { keys, count } of [
      ...byEvent.aggregates,
      ...invocations.aggregates,
      ...named,
    ]) {
      if (count > 0) {
        rows.push([keys[0], keys[1], count])
      }
    }
    for (const { keys, count } of byWorker.aggregates) {
      const withEvent = byEvent.aggregates
        .filter((a) => a.keys[0] === keys[0])
        .reduce((sum, a) => sum + a.count, 0)
      if (count > withEvent) {
        rows.push([keys[0], NO_EVENT, count - withEvent])
      }
    }
    for (const { keys, count } of browserByWorker.aggregates) {
      const withName = named
        .filter((a) => a.keys[0] === keys[0])
        .reduce((sum, a) => sum + a.count, 0)
      if (count > withName) {
        rows.push([keys[0], BROWSER_OTHER, count - withName])
      }
    }
    rows.sort(
      (a, b) =>
        b[2] - a[2] || a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]),
    )
    const table: Table = {
      columns: ['Worker', 'Event', 'Count'],
      rows: rows.map(([worker, event, count]) => [
        worker,
        event,
        String(count),
      ]),
    }
    return {
      check: 'errors',
      kind: 'errors',
      status: rows.length > 0 ? 'fail' : 'pass',
      table,
    }
  } catch (error) {
    return unknown('errors', ['errors'], error)
  }
}

// Scheduled jobs

/** UTC `YYYY-MM-DD HH:MM:SS.mmm` from the query API. */
function parseSeen(text: string | undefined) {
  if (text === undefined) {
    return undefined
  }
  const time = new Date(`${text.replace(' ', 'T')}Z`)
  return Number.isNaN(time.getTime()) ? undefined : time
}

/**
 * Each job's completion line, last written within its window by its own
 * Worker's scheduled run: a line from a request (the browser's through
 * `/api/log`, or another Worker's) does not count.
 */
export async function checkJobs(deps: CloudflareDeps): Promise<CheckResult[]> {
  const kinds = JOBS.map((job) => job.kind)
  try {
    const longest = Math.max(...JOBS.map((job) => job.windowHours))
    const { aggregates, series } = await countBy(
      deps,
      longest,
      ['$workers.scriptName', 'event'],
      [
        ourWorkers,
        eq('$metadata.type', 'cf-worker'),
        eq('$workers.eventType', 'scheduled'),
        fromServer,
        anyOf(
          'event',
          JOBS.map((job) => job.event),
        ),
      ],
    )
    return JOBS.map((job): CheckResult => {
      const ours = (keys: readonly string[]) =>
        keys[0] === job.worker && keys[1] === job.event
      const seen = aggregates.some((a) => ours(a.keys) && a.count > 0)
      const times = series
        .filter((point) => ours(point.keys))
        .map((point) => parseSeen(point.lastSeen))
      if (seen && (times.length === 0 || times.includes(undefined))) {
        throw new Unknown('unexpected response')
      }
      const last = times
        .filter((time) => time !== undefined)
        .reduce<Date | undefined>(
          (latest, time) => (latest && latest > time ? latest : time),
          undefined,
        )
      const within =
        last !== undefined &&
        deps.now.getTime() - last.getTime() <= job.windowHours * HOUR
      return {
        check: 'jobs',
        kind: job.kind,
        status: within ? 'pass' : 'fail',
        table: {
          columns: ['Job', 'Event', 'Window', 'Last written'],
          rows: [
            [
              job.name,
              job.event,
              `${String(job.windowHours)} hours`,
              last === undefined
                ? `not in the last ${String(longest)} hours`
                : formatTime(last),
            ],
          ],
        },
      }
    })
  } catch (error) {
    return [unknown('jobs', kinds, error)]
  }
}

// The database backup

interface ListedObject {
  key: string
  lastModified: string
  size: number
}

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')
const hmac = (key: string | Buffer, text: string) =>
  createHmac('sha256', key).update(text).digest()
/** RFC 3986, as SigV4 wants a query encoded. */
const encode = (text: string) =>
  encodeURIComponent(text).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  )

/**
 * A GET to R2's S3 API, signed with SigV4. A token limited to one bucket
 * lists it there only: the REST API's object listing wants the account's
 * R2 read. The S3 credentials come from the same token: its id is the
 * access key, the SHA-256 of its value the secret.
 */
function signedGet(
  deps: CloudflareDeps,
  keyId: string,
  bucket: string,
  params: Record<string, string>,
) {
  const host = `${deps.accountId}.eu.r2.cloudflarestorage.com`
  const query = Object.keys(params)
    .sort()
    .map((name) => `${encode(name)}=${encode(params[name])}`)
    .join('&')
  const time = deps.now.toISOString().replace(/[-:]|\.\d{3}/g, '')
  const day = time.slice(0, 8)
  const payload = sha256('')
  const signed = 'host;x-amz-content-sha256;x-amz-date'
  const request = [
    'GET',
    `/${bucket}`,
    query,
    `host:${host}\nx-amz-content-sha256:${payload}\nx-amz-date:${time}\n`,
    signed,
    payload,
  ].join('\n')
  const scope = `${day}/auto/s3/aws4_request`
  const toSign = ['AWS4-HMAC-SHA256', time, scope, sha256(request)].join('\n')
  let key = hmac(`AWS4${sha256(deps.token)}`, day)
  for (const part of ['auto', 's3', 'aws4_request']) {
    key = hmac(key, part)
  }
  const signature = createHmac('sha256', key).update(toSign).digest('hex')
  return {
    url: `https://${host}/${bucket}?${query}`,
    init: () => ({
      headers: {
        'x-amz-date': time,
        'x-amz-content-sha256': payload,
        authorization: `AWS4-HMAC-SHA256 Credential=${keyId}/${scope}, SignedHeaders=${signed}, Signature=${signature}`,
      },
    }),
  }
}

const unescapeXml = (text: string) =>
  text
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .replaceAll('&amp;', '&')

function element(xml: string, name: string) {
  const text = new RegExp(`<${name}>([^<]*)</${name}>`).exec(xml)?.[1]
  return text === undefined ? undefined : unescapeXml(text)
}

/** Every object under `prefix`, a `ListObjectsV2` page at a time. */
async function listObjects(
  deps: CloudflareDeps,
  bucket: string,
  prefix: string,
): Promise<ListedObject[]> {
  const verified = (await cloudflare(deps, '/tokens/verify')) as {
    result?: { id?: unknown }
  }
  const keyId = verified.result?.id
  if (typeof keyId !== 'string') {
    throw new Unknown('unexpected response')
  }
  const objects: ListedObject[] = []
  let token: string | undefined
  do {
    const { url, init } = signedGet(deps, keyId, bucket, {
      'list-type': '2',
      prefix,
      ...(token === undefined ? {} : { 'continuation-token': token }),
    })
    const xml = await (await send(deps, url, init)).text()
    if (!xml.includes('<ListBucketResult')) {
      throw new Unknown('unexpected response')
    }
    for (const [contents] of xml.matchAll(/<Contents>.*?<\/Contents>/gs)) {
      const key = element(contents, 'Key')
      const lastModified = element(contents, 'LastModified')
      const size = Number(element(contents, 'Size'))
      if (key === undefined || lastModified === undefined || !(size >= 0)) {
        throw new Unknown('unexpected response')
      }
      objects.push({ key, lastModified, size })
    }
    token =
      element(xml, 'IsTruncated') === 'true'
        ? element(xml, 'NextContinuationToken')
        : undefined
  } while (token)
  return objects
}

/** The newest dump `d1/<date>.sql`: under 26 hours old and not empty. */
export async function checkDatabaseBackup(
  deps: CloudflareDeps,
): Promise<CheckResult> {
  try {
    const objects = await listObjects(deps, BACKUP_BUCKET, DUMP_PREFIX)

    const newest = objects
      .filter((object) => object.key.endsWith('.sql'))
      .sort((a, b) => a.key.localeCompare(b.key))
      .at(-1)
    const columns = ['Dump', 'Written', 'Age', 'Size']
    if (!newest) {
      return {
        check: 'database-backup',
        kind: 'database-backup',
        status: 'fail',
        table: { columns, rows: [['none', '', '', '']] },
      }
    }
    const written = new Date(newest.lastModified)
    if (Number.isNaN(written.getTime())) {
      throw new Unknown('unexpected response')
    }
    const age = deps.now.getTime() - written.getTime()
    const ageHours = Math.floor(age / HOUR)
    const ok = age <= DUMP_MAX_AGE_HOURS * HOUR && newest.size > 0
    return {
      check: 'database-backup',
      kind: 'database-backup',
      status: ok ? 'pass' : 'fail',
      table: {
        columns,
        rows: [
          [
            newest.key,
            formatTime(written),
            `${String(ageHours)} hours`,
            newest.size === 0
              ? 'empty'
              : `${String(Math.round(newest.size / 1000))} KB`,
          ],
        ],
      },
    }
  } catch (error) {
    return unknown('database-backup', ['database-backup'], error)
  }
}

/**
 * Every check, independently: one that cannot run, or that throws, does
 * not stop the others. A check that throws (a bug in the monitor) is
 * unknown with the reason `monitor error`.
 */
export async function runChecks(deps: CloudflareDeps): Promise<CheckResult[]> {
  const checks: {
    check: CheckName
    kinds: readonly AlertKind[]
    run: () => Promise<CheckResult | CheckResult[]>
  }[] = [
    {
      check: 'site',
      kinds: ['site'],
      run: () => checkSite(deps.fetch, deps.sleep),
    },
    { check: 'errors', kinds: ['errors'], run: () => checkErrors(deps) },
    {
      check: 'jobs',
      kinds: JOBS.map((job) => job.kind),
      run: () => checkJobs(deps),
    },
    {
      check: 'database-backup',
      kinds: ['database-backup'],
      run: () => checkDatabaseBackup(deps),
    },
  ]
  const settled = await Promise.allSettled(checks.map((c) => c.run()))
  return settled.flatMap((outcome, index): CheckResult[] => {
    if (outcome.status === 'fulfilled') {
      return Array.isArray(outcome.value) ? outcome.value : [outcome.value]
    }
    const { check, kinds } = checks[index]
    return [{ check, kinds, status: 'unknown', reason: 'monitor error' }]
  })
}
