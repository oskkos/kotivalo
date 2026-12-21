import { describe, expect, test, vi } from 'vitest'
import {
  checkDatabaseBackup,
  checkErrors,
  checkJobs,
  checkSite,
  runChecks,
  type CheckResult,
  type CloudflareDeps,
} from './checks'

// Responses shaped after the real ones (Workers Observability `telemetry/
// query` with the `calculations` view, R2 REST object listing), as read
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
                firstSeen: lastSeen[a.groups[0].value],
                lastSeen: lastSeen[a.groups[0].value],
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

/** The three errors queries: lines per event, lines per Worker, invocations. */
function errorsRoute(
  lines: [string, string | undefined, number][],
  invocations: [string, string, number][] = [],
): Route {
  return ({ query }) => {
    switch (groupedBy(query)) {
      case '$workers.scriptName,event':
        return calculations(
          lines
            .filter(([, event]) => event !== undefined)
            .map(([worker, event, count]) =>
              aggregate(
                { '$workers.scriptName': worker, event: event ?? '' },
                count,
              ),
            ),
        )
      case '$workers.scriptName': {
        const totals = new Map<string, number>()
        for (const [worker, , count] of lines) {
          totals.set(worker, (totals.get(worker) ?? 0) + count)
        }
        return calculations(
          [...totals].map(([worker, count]) =>
            aggregate({ '$workers.scriptName': worker }, count),
          ),
        )
      }
      case '$workers.scriptName,$workers.outcome':
        return calculations(
          invocations.map(([worker, outcome, count]) =>
            aggregate(
              { '$workers.scriptName': worker, '$workers.outcome': outcome },
              count,
            ),
          ),
        )
      default:
        return new Response(null, { status: 400 })
    }
  }
}

function jobsRoute(lastSeen: Record<string, string>): Route {
  return () =>
    calculations(
      Object.keys(lastSeen).map((event) => aggregate({ event }, 1)),
      lastSeen,
    )
}

function listing(
  objects: { key: string; last_modified: string; size: number }[],
  cursor?: string,
) {
  return Response.json({
    success: true,
    errors: [],
    messages: [],
    result: objects.map((o) => ({
      ...o,
      etag: 'etag',
      http_metadata: { contentType: 'application/sql' },
      custom_metadata: {},
      storage_class: 'Standard',
    })),
    result_info: {
      cursor: cursor ?? '',
      is_truncated: cursor !== undefined,
      per_page: 1000,
    },
  })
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
    const request = deps(errorsRoute([]))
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
    expect(lines).toHaveLength(2)
    for (const body of lines) {
      expect(body).toContain(
        '"key":"$metadata.level","operation":"eq","type":"string","value":"error"',
      )
    }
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
        () =>
          listing([
            {
              key: 'd1/2026-12-21.sql',
              last_modified: '2026-12-21T01:00:50.000Z',
              size: 410_000,
            },
            {
              key: 'd1/2026-12-22.sql',
              last_modified: '2026-12-22T01:00:00.000Z',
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
        () =>
          listing([
            {
              key: 'd1/2026-12-21.sql',
              last_modified: '2026-12-21T01:00:00.000Z',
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
        () =>
          listing([
            {
              key: 'd1/2026-12-22.sql',
              last_modified: '2026-12-22T03:00:00.000Z',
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

  test('the listing is read page by page, from the EU jurisdiction', async () => {
    const request = deps(({ url }) =>
      url.searchParams.get('cursor') === 'next'
        ? listing([
            {
              key: 'd1/2026-12-22.sql',
              last_modified: '2026-12-22T01:00:00.000Z',
              size: 1,
            },
          ])
        : listing(
            [
              {
                key: 'd1/2026-12-01.sql',
                last_modified: '2026-12-01T01:00:00.000Z',
                size: 1,
              },
            ],
            'next',
          ),
    )
    expect((await checkDatabaseBackup(request)).status).toBe('pass')
    const calls = vi.mocked(request.fetch).mock.calls
    expect(calls).toHaveLength(2)
    for (const [url, init] of calls) {
      expect(url instanceof Request ? url.url : url.toString()).toContain(
        '/r2/buckets/kotivalo-backups/objects?prefix=d1%2F',
      )
      expect(init?.headers).toMatchObject({ 'cf-r2-jurisdiction': 'eu' })
    }
  })

  test('no dump at all fails', async () => {
    expect((await checkDatabaseBackup(deps(() => listing([])))).status).toBe(
      'fail',
    )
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
        if (url.pathname.includes('/r2/')) {
          throw new TypeError('fetch failed')
        }
        if (groupedBy(query) === 'event') {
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
    const result = await checkDatabaseBackup(
      deps(() => {
        if (first) {
          first = false
          return new Response(null, { status: 502 })
        }
        return listing([
          {
            key: 'd1/2026-12-22.sql',
            last_modified: '2026-12-22T01:00:00.000Z',
            size: 1,
          },
        ])
      }),
    )
    expect(result.status).toBe('pass')
  })

  test('a check that throws is unknown and the others still run', async () => {
    const results = await runChecks({
      ...deps(() => listing([])),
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
