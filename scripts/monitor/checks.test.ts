import { describe, expect, test, vi } from 'vitest'
import {
  checkDatabaseBackup,
  checkErrors,
  checkJobs,
  checkSite,
  JOBS,
  runChecks,
  type CheckResult,
  type CloudflareDeps,
} from './checks'

// Responses shaped after the real ones (Workers Observability `telemetry/
// query` with the `calculations` view, R2's S3 `ListObjectsV2`), as read
// from production on 2026-12-21.

type Groups = Record<string, string>

function aggregate(groups: Groups, count: number) {
  const list = Object.entries(groups).map(([key, value]) => ({ key, value }))
  return {
    groups: list,
    groupKey: list.map((g) => g.value).join(' ⬤ '),
    value: count,
    interval: 1,
    sampleInterval: 1,
    count,
  }
}

function calculations(
  aggregates: ReturnType<typeof aggregate>[],
  lastSeen: Record<string, string> = {},
) {
  return Response.json({
    success: true,
    errors: [],
    messages: [],
    result: {
      run: {},
      statistics: { elapsed: 0.1, rows_read: 100, bytes_read: 1000 },
      calculations: [
        {
          calculation: 'count',
          aggregates,
          series: [
            {
              time: '2026-12-21 10:00:00',
              data: aggregates.map((a) => ({
                groups: a.groups,
                groupKey: a.groupKey,
                value: a.count,
                firstSeen: lastSeen[a.groupKey],
                lastSeen: lastSeen[a.groupKey],
                interval: 1,
                sampleInterval: 1,
                count: a.count,
              })),
            },
          ],
        },
      ],
    },
  })
}

interface Query {
  view: string
  timeframe: { from: number; to: number }
  parameters: {
    calculations: { operator: string }[]
    groupBys: { value: string }[]
    filters: unknown[]
  }
}

type Route = (request: {
  url: URL
  init: RequestInit
  query?: Query
}) => Response | Promise<Response>

function fakeFetch(route: Route) {
  return vi.fn<typeof fetch>((input, init = {}) => {
    const url = new URL(input instanceof Request ? input.url : String(input))
    const query =
      typeof init.body === 'string'
        ? (JSON.parse(init.body) as Query)
        : undefined
    return Promise.resolve(route({ url, init, query }))
  })
}

/** The JSON bodies of the requests a check sent. */
function sentBodies(request: CloudflareDeps) {
  return vi
    .mocked(request.fetch)
    .mock.calls.map(([, init]) =>
      typeof init?.body === 'string' ? init.body : '',
    )
}

const groupedBy = (query: Query | undefined) =>
  query?.parameters.groupBys.map((g) => g.value).join(',')

function deps(route: Route, now = '2026-12-22T05:00:00Z'): CloudflareDeps {
  return {
    fetch: fakeFetch(route),
    sleep: () => Promise.resolve(),
    now: new Date(now),
    accountId: 'account',
    token: 'token',
  }
}

type Fields = Record<string, string>
type QueryFilter =
  | { key: string; operation: string; value?: string }
  | { kind: 'group'; filterCombination: 'and' | 'or'; filters: QueryFilter[] }

/** A filter as the API applies it: `neq` drops a row without the key. */
function matches(fields: Fields, filter: QueryFilter): boolean {
  if ('kind' in filter) {
    const each = filter.filters.map((f) => matches(fields, f))
    return filter.filterCombination === 'or'
      ? each.some(Boolean)
      : each.every(Boolean)
  }
  const value = fields[filter.key] as string | undefined
  switch (filter.operation) {
    case 'eq':
      return value === filter.value
    case 'neq':
      return value !== undefined && value !== filter.value
    case 'is_null':
      return value === undefined
    default:
      throw new Error(`unknown operation ${filter.operation}`)
  }
}

/**
 * The query API over a list of stored rows: filtered, grouped by the
 * query's keys (a row without one of them left out) and counted, with
 * each group's `lastSeen`.
 */
function telemetry(
  rows: { fields: Fields; count: number; lastSeen?: string }[],
): Route {
  return ({ query }) => {
    if (!query) {
      return new Response(null, { status: 400 })
    }
    const keys = query.parameters.groupBys.map((g) => g.value)
    const groups = new Map<string, { groups: Groups; count: number }>()
    const lastSeen: Record<string, string> = {}
    for (const { fields, count, lastSeen: seen } of rows) {
      const filters = query.parameters.filters as QueryFilter[]
      if (
        !filters.every((f) => matches(fields, f)) ||
        keys.some((key) => !(key in fields))
      ) {
        continue
      }
      const group = Object.fromEntries(keys.map((key) => [key, fields[key]]))
      const id = keys.map((key) => fields[key]).join(' ⬤ ')
      const entry = groups.get(id) ?? { groups: group, count: 0 }
      entry.count += count
      groups.set(id, entry)
      if (seen && !(lastSeen[id] && lastSeen[id] > seen)) {
        lastSeen[id] = seen
      }
    }
    return calculations(
      [...groups.values()].map((g) => aggregate(g.groups, g.count)),
      lastSeen,
    )
  }
}

const serverLine = (
  worker: string,
  event: string | undefined,
  more: Fields = {},
): Fields => ({
  '$workers.scriptName': worker,
  '$workers.eventType': 'fetch',
  '$metadata.type': 'cf-worker',
  '$metadata.level': 'error',
  ...(event === undefined ? {} : { event }),
  ...more,
})
const browserLine = (event: string): Fields =>
  serverLine('kotivalo', event, { source: 'client' })

/** Error lines of the server and the browser, and invocations. */
function errorsRoute(
  lines: [string, string | undefined, number][],
  invocations: [string, string, number][] = [],
  browser: [string, number][] = [],
): Route {
  return telemetry([
    ...lines.map(([worker, event, count]) => ({
      fields: serverLine(worker, event),
      count,
    })),
    ...browser.map(([event, count]) => ({ fields: browserLine(event), count })),
    ...invocations.map(([worker, outcome, count]) => ({
      fields: {
        '$workers.scriptName': worker,
        '$metadata.type': 'cf-worker-event',
        '$metadata.level': 'error',
        '$workers.outcome': outcome,
      },
      count,
    })),
  ])
}

/** A scheduled run's `info` line of a Worker. */
const completionLine = (worker: string, event: string): Fields =>
  serverLine(worker, event, {
    '$workers.eventType': 'scheduled',
    '$metadata.level': 'info',
  })

/** Each job's completion line from its own Worker's scheduled run. */
function jobsRoute(
  lastSeen: Record<string, string>,
  others: { fields: Fields; lastSeen: string }[] = [],
): Route {
  return telemetry([
    ...Object.entries(lastSeen).map(([event, seen]) => ({
      fields: completionLine(
        JOBS.find((job) => job.event === event)?.worker ?? '',
        event,
      ),
      count: 1,
      lastSeen: seen,
    })),
    ...others.map((other) => ({ ...other, count: 1 })),
  ])
}

/** `tokens/verify`, which gives the S3 access key: the token's id. */
const verified = () =>
  Response.json({
    success: true,
    errors: [],
    messages: [],
    result: { id: 'token-id', status: 'active' },
  })

const escapeXml = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

/** A `ListObjectsV2` page of R2's S3 API, as R2 answers it. */
function listing(
  objects: { key: string; lastModified: string; size: number }[],
  next?: string,
) {
  const contents = objects
    .map(
      (o) =>
        `<Contents><Key>${escapeXml(o.key)}</Key><Size>${String(o.size)}</Size><LastModified>${o.lastModified}</LastModified><ETag>&quot;etag&quot;</ETag><StorageClass>STANDARD</StorageClass></Contents>`,
    )
    .join('')
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><ListBucketResult xmlns="http://s3.amazonaws.com/doc/2006-03-01/"><Name>kotivalo-backups</Name>${contents}<IsTruncated>${String(next !== undefined)}</IsTruncated><Prefix>d1/</Prefix><MaxKeys>1000</MaxKeys>${next === undefined ? '' : `<NextContinuationToken>${escapeXml(next)}</NextContinuationToken>`}<KeyCount>${String(objects.length)}</KeyCount></ListBucketResult>`,
    { headers: { 'content-type': 'application/xml' } },
  )
}

type Listed = { key: string; lastModified: string; size: number }[]

/** The bucket over S3, one page per list, and the token check. */
function bucket(...pages: Listed[]): Route {
  return ({ url }) => {
    if (url.pathname.endsWith('/tokens/verify')) {
      return verified()
    }
    const token = url.searchParams.get('continuation-token')
    const index = token === null ? 0 : Number(token.slice('page=='.length))
    const next =
      index + 1 < pages.length ? `page==${String(index + 1)}` : undefined
    return listing(pages[index] ?? [], next)
  }
}

function failing(result: CheckResult) {
  expect(result.status).toBe('fail')
  return result.status === 'fail' ? result.table.rows : []
}

describe('Alerting when the site is down', () => {
  function site(answers: Record<string, (Response | undefined)[]>) {
    const sleep = vi.fn(() => Promise.resolve())
    const request = fakeFetch(({ url }) => {
      const next = answers[url.pathname].shift()
      return next ?? new Response('ok')
    })
    return { sleep, request }
  }

  test('A site that fails twice is down', async () => {
    const { request, sleep } = site({
      '/': [],
      '/sign-in': [
        new Response(null, { status: 503 }),
        new Response(null, { status: 503 }),
      ],
    })
    const result = await checkSite(request, sleep)
    expect(failing(result)).toEqual([['/sign-in', '503']])
    expect(sleep).toHaveBeenCalledWith(30_000)
    expect(request).toHaveBeenCalledTimes(4)
  })

  test('A site that recovers on the retry is up', async () => {
    const { request, sleep } = site({
      '/': [new Response(null, { status: 502 }), new Response('ok')],
      '/sign-in': [],
    })
    expect((await checkSite(request, sleep)).status).toBe('pass')
    expect(sleep).toHaveBeenCalledOnce()
  })

  test('A bot check is not a down site', async () => {
    const challenge = () =>
      new Response('just a moment', {
        status: 403,
        headers: { 'cf-mitigated': 'challenge' },
      })
    const { request, sleep } = site({
      '/': [challenge(), challenge()],
      '/sign-in': [],
    })
    expect(await checkSite(request, sleep)).toEqual({
      check: 'site',
      kinds: ['site'],
      status: 'unknown',
      reason: 'bot check',
    })
  })

  test('a bot check on one page does not hide the other page being down', async () => {
    const challenge = () =>
      new Response('just a moment', {
        status: 403,
        headers: { 'cf-mitigated': 'challenge' },
      })
    const { request, sleep } = site({
      '/': [challenge(), challenge()],
      '/sign-in': [
        new Response(null, { status: 500 }),
        new Response(null, { status: 500 }),
      ],
    })
    expect(failing(await checkSite(request, sleep))).toEqual([
      ['/sign-in', '500'],
    ])
  })

  test('a page that never answers is down', async () => {
    const request = vi.fn<typeof fetch>(() =>
      Promise.reject(new TypeError('fetch failed')),
    )
    const result = await checkSite(request, () => Promise.resolve())
    expect(failing(result)).toEqual([
      ['/', 'no response'],
      ['/sign-in', 'no response'],
    ])
  })
})

describe('Alerting on errors in production', () => {
  test('Error lines fail the check', async () => {
    const result = await checkErrors(
      deps(errorsRoute([['kotivalo', 'reminders.push_run_failed', 3]])),
    )
    expect(failing(result)).toEqual([
      ['kotivalo', 'reminders.push_run_failed', '3'],
    ])
  })

  test('A failed invocation fails the check', async () => {
    const result = await checkErrors(
      deps(errorsRoute([], [['kotivalo-backup', 'exceededCpu', 1]])),
    )
    expect(failing(result)).toEqual([['kotivalo-backup', 'exceededCpu', '1']])
  })

  test('Cancelled requests and warnings are not errors', async () => {
    // The queries themselves leave out `canceled` and every level but
    // `error`, so the API answers no rows for them.
    const request = deps(
      telemetry([
        {
          fields: {
            '$workers.scriptName': 'kotivalo',
            '$metadata.type': 'cf-worker-event',
            '$workers.outcome': 'canceled',
          },
          count: 40,
        },
        {
          fields: serverLine('kotivalo', 'authentication.limit_reached', {
            '$metadata.level': 'warn',
          }),
          count: 12,
        },
      ]),
    )
    expect((await checkErrors(request)).status).toBe('pass')

    const bodies = sentBodies(request)
    const invocations = bodies.filter((body) =>
      body.includes('$workers.outcome'),
    )
    const lines = bodies.filter((body) => !body.includes('$workers.outcome'))
    expect(invocations).toHaveLength(1)
    expect(invocations[0]).toContain(
      '"operation":"neq","type":"string","value":"canceled"',
    )
    expect(invocations[0]).toContain(
      '"operation":"neq","type":"string","value":"ok"',
    )
    expect(lines).toHaveLength(5)
    for (const body of lines) {
      expect(body).toContain(
        '"key":"$metadata.level","operation":"eq","type":"string","value":"error"',
      )
    }
  })

  const lost = (key: string, event?: string, more: Fields = {}) => ({
    fields: serverLine('kotivalo', event, {
      [key]: 'Network connection lost.',
      ...more,
    }),
    count: 4,
  })

  test('A lost connection is not an error', async () => {
    // The text is looked for in both of the API's fields for it.
    for (const key of ['$metadata.error', '$metadata.message']) {
      const result = await checkErrors(deps(telemetry([lost(key)])))
      expect(result.status).toBe('pass')
    }
  })

  test('errors beside a lost connection still count', async () => {
    const result = await checkErrors(
      deps(
        telemetry([
          lost('$metadata.error'),
          lost('$metadata.error', 'http.unhandled_error'),
          {
            fields: serverLine('kotivalo', undefined, {
              '$metadata.error': 'Something else',
            }),
            count: 2,
          },
        ]),
      ),
    )
    expect(failing(result)).toEqual([
      ['kotivalo', 'http.unhandled_error', '4'],
      ['kotivalo', '(no event)', '2'],
    ])
  })

  test('a connection lost in a scheduled run counts', async () => {
    const scheduled = { '$workers.eventType': 'scheduled' }
    const result = await checkErrors(
      deps(telemetry([lost('$metadata.error', undefined, scheduled)])),
    )
    expect(failing(result)).toEqual([['kotivalo', '(no event)', '4']])
  })

  test('The query asks only for counts', async () => {
    const request = deps(errorsRoute([]))
    await checkErrors(request)
    const queries = sentBodies(request).map((body) => JSON.parse(body) as Query)
    expect(queries.length).toBeGreaterThan(0)
    for (const query of queries) {
      expect(query.view).toBe('calculations')
      expect(query.parameters.calculations).toEqual([{ operator: 'count' }])
      expect(query.timeframe.to - query.timeframe.from).toBe(24 * 3_600_000)
    }
    expect(
      queries.map((q) => q.parameters.groupBys.map((g) => g.value)),
    ).toContainEqual(['$workers.scriptName', 'event'])
  })

  test('A browser line with an invented event is not named', async () => {
    const result = await checkErrors(
      deps(
        errorsRoute(
          [['kotivalo', 'exception', 1]],
          [],
          [
            ['any_words_or_a_persons_name.here', 5],
            ['made_up.event', 2],
            ['app.render_error', 3],
          ],
        ),
      ),
    )
    expect(failing(result)).toEqual([
      ['kotivalo', '(browser: other event)', '7'],
      ['kotivalo', 'app.render_error', '3'],
      ['kotivalo', 'exception', '1'],
    ])
  })

  test("the server's lines are those without a source", async () => {
    const request = deps(errorsRoute([]))
    await checkErrors(request)
    const lines = sentBodies(request)
      .map((body) => JSON.parse(body) as Query)
      .filter(
        (q) =>
          !q.parameters.groupBys.some((g) => g.value === '$workers.outcome'),
      )
      .map((q) => JSON.stringify(q.parameters.filters))
    const server = lines.filter((f) => !f.includes('"value":"client"'))
    expect(server).toHaveLength(3)
    for (const filters of server) {
      expect(filters).toContain(
        '{"key":"source","operation":"is_null","type":"string"}',
      )
    }
    // A browser line is never counted among the server's.
    const browser = lines.filter((f) => f.includes('"value":"client"'))
    expect(browser).toHaveLength(2)
    for (const filters of browser) {
      expect(filters).toContain(
        '{"key":"source","operation":"eq","type":"string","value":"client"}',
      )
    }
  })

  test('error lines without an event are counted as (no event)', async () => {
    const result = await checkErrors(
      deps(
        errorsRoute([
          ['kotivalo', 'app.uncaught_error', 4],
          ['kotivalo', undefined, 2],
        ]),
      ),
    )
    expect(failing(result)).toEqual([
      ['kotivalo', 'app.uncaught_error', '4'],
      ['kotivalo', '(no event)', '2'],
    ])
  })
})

describe('Alerting when a scheduled job has not run', () => {
  const all = {
    'privacy.expired_data_deleted': '2026-12-22 03:00:40.100',
    'reminders.run_completed': '2026-12-22 03:01:00.000',
    'reminders.push_run_completed': '2026-12-21 10:00:20.000',
    'backup.files_backed_up': '2026-12-22 04:30:20.000',
  }
  const statusOf = (results: CheckResult[], kind: string) =>
    results.find((r) => r.status !== 'unknown' && r.kind === kind)?.status

  test('A daily job within its window passes', async () => {
    const results = await checkJobs(
      deps(
        jobsRoute({
          ...all,
          'reminders.run_completed': '2026-12-21 03:01:00.000',
        }),
        '2026-12-22T05:00:00Z',
      ),
    )
    expect(statusOf(results, 'job:reminders')).toBe('pass')
    expect(results.every((r) => r.status === 'pass')).toBe(true)
  })

  test('A daily job past its window fails', async () => {
    const results = await checkJobs(
      deps(
        jobsRoute({
          ...all,
          'backup.files_backed_up': '2026-12-22 11:30:00.000',
        }),
        '2026-12-22T12:01:00Z',
      ),
    )
    const push = results.find(
      (r) => r.status !== 'unknown' && r.kind === 'job:push-reminders',
    )
    expect(push && failing(push)).toEqual([
      [
        'Push reminders',
        'reminders.push_run_completed',
        '26 hours',
        '2026-12-21 10:00 UTC',
      ],
    ])
  })

  test('The file backup has not run for 3 hours', async () => {
    const results = await checkJobs(
      deps(
        jobsRoute({
          ...all,
          'backup.files_backed_up': '2026-12-22 10:30:00.000',
        }),
        '2026-12-22T14:00:00Z',
      ),
    )
    expect(statusOf(results, 'job:file-backup')).toBe('fail')
  })

  test('A completion line from elsewhere does not count', async () => {
    const recent = '2026-12-22 04:59:00.000'
    const results = await checkJobs(
      deps(
        jobsRoute(
          {
            ...all,
            'reminders.run_completed': '2026-12-20 03:01:00.000',
            'backup.files_backed_up': '2026-12-22 01:30:00.000',
          },
          [
            // The browser, through /api/log.
            {
              fields: {
                ...browserLine('reminders.run_completed'),
                '$metadata.level': 'info',
              },
              lastSeen: recent,
            },
            // The app's Worker, not the backup Worker.
            {
              fields: completionLine('kotivalo', 'backup.files_backed_up'),
              lastSeen: recent,
            },
            // A request of the right Worker, not its scheduled run.
            {
              fields: serverLine('kotivalo', 'reminders.run_completed', {
                '$metadata.level': 'info',
              }),
              lastSeen: recent,
            },
          ],
        ),
        '2026-12-22T05:00:00Z',
      ),
    )
    expect(statusOf(results, 'job:reminders')).toBe('fail')
    expect(statusOf(results, 'job:file-backup')).toBe('fail')
    expect(statusOf(results, 'job:cleanup')).toBe('pass')
  })

  test('a job with no line in the whole window fails', async () => {
    const results = await checkJobs(
      deps(
        jobsRoute(
          Object.fromEntries(
            Object.entries(all).filter(
              ([event]) => event !== 'privacy.expired_data_deleted',
            ),
          ),
        ),
      ),
    )
    const cleanup = results.find(
      (r) => r.status !== 'unknown' && r.kind === 'job:cleanup',
    )
    expect(cleanup && failing(cleanup)).toEqual([
      [
        'Daily cleanup',
        'privacy.expired_data_deleted',
        '26 hours',
        'not in the last 26 hours',
      ],
    ])
  })
})

describe('Alerting when the database backup is missing', () => {
  test("Last night's dump passes", async () => {
    const result = await checkDatabaseBackup(
      deps(
        bucket([
          {
            key: 'd1/2026-12-21.sql',
            lastModified: '2026-12-21T01:00:50.000Z',
            size: 410_000,
          },
          {
            key: 'd1/2026-12-22.sql',
            lastModified: '2026-12-22T01:00:00.000Z',
            size: 412_000,
          },
        ]),
        '2026-12-22T09:00:00Z',
      ),
    )
    expect(result.status).toBe('pass')
  })

  test('A dump older than 26 hours fails', async () => {
    const result = await checkDatabaseBackup(
      deps(
        bucket([
          {
            key: 'd1/2026-12-21.sql',
            lastModified: '2026-12-21T01:00:00.000Z',
            size: 410_000,
          },
        ]),
        '2026-12-22T04:00:00Z',
      ),
    )
    expect(failing(result)).toEqual([
      ['d1/2026-12-21.sql', '2026-12-21 01:00 UTC', '27 hours', '410 KB'],
    ])
  })

  test('An empty dump fails', async () => {
    const result = await checkDatabaseBackup(
      deps(
        bucket([
          {
            key: 'd1/2026-12-22.sql',
            lastModified: '2026-12-22T03:00:00.000Z',
            size: 0,
          },
        ]),
        '2026-12-22T05:00:00Z',
      ),
    )
    expect(failing(result)[0]).toEqual([
      'd1/2026-12-22.sql',
      '2026-12-22 03:00 UTC',
      '2 hours',
      'empty',
    ])
  })

  test('the listing is read page by page, signed, from the EU jurisdiction', async () => {
    const request = deps(
      bucket(
        [
          {
            key: 'd1/2026-12-01.sql',
            lastModified: '2026-12-01T01:00:00.000Z',
            size: 1,
          },
        ],
        [
          {
            key: 'd1/2026-12-22.sql',
            lastModified: '2026-12-22T01:00:00.000Z',
            size: 1,
          },
        ],
      ),
    )
    const result = await checkDatabaseBackup(request)
    expect(result.status).toBe('pass')
    const calls = vi.mocked(request.fetch).mock.calls.map(([url, init]) => ({
      url: url instanceof Request ? url.url : url.toString(),
      headers: (init?.headers ?? {}) as Record<string, string>,
    }))
    expect(calls.map((c) => c.url)).toEqual([
      'https://api.cloudflare.com/client/v4/accounts/account/tokens/verify',
      'https://account.eu.r2.cloudflarestorage.com/kotivalo-backups?list-type=2&prefix=d1%2F',
      'https://account.eu.r2.cloudflarestorage.com/kotivalo-backups?continuation-token=page%3D%3D1&list-type=2&prefix=d1%2F',
    ])
    for (const { headers } of calls.slice(1)) {
      expect(headers['x-amz-date']).toBe('20261222T050000Z')
      expect(headers.authorization).toMatch(
        /^AWS4-HMAC-SHA256 Credential=token-id\/20261222\/auto\/s3\/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=[0-9a-f]{64}$/,
      )
      // The token itself goes only to the Cloudflare API, never to S3.
      expect(JSON.stringify(headers)).not.toContain('Bearer')
    }
  })

  test('a listing that is not one is unknown', async () => {
    const result = await checkDatabaseBackup(
      deps(({ url }) =>
        url.pathname.endsWith('/tokens/verify')
          ? verified()
          : new Response('<html>maintenance</html>'),
      ),
    )
    expect(result).toEqual({
      check: 'database-backup',
      kinds: ['database-backup'],
      status: 'unknown',
      reason: 'unexpected response',
    })
  })

  test('no dump at all fails', async () => {
    expect((await checkDatabaseBackup(deps(bucket([])))).status).toBe('fail')
  })
})

describe('Alerting when a check cannot run', () => {
  test('A refused token is reported, not taken as healthy', async () => {
    const request = deps(
      () => new Response('{"success":false}', { status: 403 }),
    )
    expect(await checkErrors(request)).toEqual({
      check: 'errors',
      kinds: ['errors'],
      status: 'unknown',
      reason: 'status 403',
    })
    // Each request is tried twice before it counts as unknown.
    expect(vi.mocked(request.fetch).mock.calls.length).toBeGreaterThanOrEqual(2)
  })

  test('One check that cannot run does not stop the others', async () => {
    const site = (path: string) => path === '/' || path === '/sign-in'
    const results = await runChecks(
      deps(({ url, query }) => {
        if (url.origin === 'https://kotivalo.app' && site(url.pathname)) {
          return new Response('ok')
        }
        if (url.pathname.endsWith('/tokens/verify')) {
          return verified()
        }
        if (url.hostname.endsWith('.r2.cloudflarestorage.com')) {
          throw new TypeError('fetch failed')
        }
        if (groupedBy(query) === '$workers.scriptName,event') {
          return jobsRoute({
            'privacy.expired_data_deleted': '2026-12-22 03:00:40.100',
            'reminders.run_completed': '2026-12-22 03:01:00.000',
            'reminders.push_run_completed': '2026-12-21 10:00:20.000',
            'backup.files_backed_up': '2026-12-22 04:30:20.000',
          })({ url, init: {}, query })
        }
        return errorsRoute([])({ url, init: {}, query })
      }),
    )
    expect(results).toContainEqual({
      check: 'database-backup',
      kinds: ['database-backup'],
      status: 'unknown',
      reason: 'no response',
    })
    expect(
      results.filter((r) => r.check !== 'database-backup').map((r) => r.status),
    ).toEqual(['pass', 'pass', 'pass', 'pass', 'pass', 'pass'])
  })

  test('a retry that answers is not unknown', async () => {
    let first = true
    const answer = bucket([
      {
        key: 'd1/2026-12-22.sql',
        lastModified: '2026-12-22T01:00:00.000Z',
        size: 1,
      },
    ])
    const result = await checkDatabaseBackup(
      deps((request) => {
        if (
          first &&
          request.url.hostname.endsWith('.r2.cloudflarestorage.com')
        ) {
          first = false
          return new Response(null, { status: 502 })
        }
        return answer(request)
      }),
    )
    expect(result.status).toBe('pass')
  })

  test('a check that throws is unknown and the others still run', async () => {
    const results = await runChecks({
      ...deps(bucket([])),
      fetch: vi.fn<typeof fetch>(() => Promise.resolve(new Response('ok'))),
      get now(): Date {
        throw new Error('bug')
      },
    })
    expect(results.find((r) => r.check === 'site')?.status).toBe('pass')
    expect(results.find((r) => r.check === 'errors')).toEqual({
      check: 'errors',
      kinds: ['errors'],
      status: 'unknown',
      reason: 'monitor error',
    })
  })
})
