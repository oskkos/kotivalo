// The sources of the cost-of-living index's figures behind the context's
// `indexSource` (src/server/index-figures/index-figures.ts; openspec:
// rent-increases, design.md decision 4):
// - statfin (production, staging): Statistics Finland's open data over
//   `fetch`, table 11xl, one request with no personal data in it
// - fixed (local runs, tests, CI, the open demo): a committed table of real
//   figures, so nothing calls out; the test header `x-test-index: fail`
//   makes it fail where the test hooks are open
// INDEX_SOURCE in wrangler.jsonc picks one, as AI_PROVIDER does.
import {
  IndexError,
  type IndexFigure,
  type IndexSeries,
  type IndexSource,
} from '#/server/index-figures/index-figures'
import { FIXED_FIGURES } from '#/server/index-figures/fixed-figures'
import { readJsonStat } from '#/server/index-figures/json-stat'

/**
 * The only address the app asks for index figures: Statistics Finland's
 * PxWeb API, table 11xl (Elinkustannusindeksi 1951:10=100). Fixed here, not
 * a setting.
 */
export const STATFIN_URL =
  'https://pxdata.stat.fi/PxWeb/api/v1/fi/StatFin/khi/11xl.px'

/** A call that takes longer is given up and not retried. */
export const STATFIN_TIMEOUT_MS = 5_000

/**
 * What a moved table or a renamed variable answers: it doesn't pass by
 * itself, so it is an error to look at and not a failed call.
 */
const TABLE_CHANGED: ReadonlySet<number> = new Set([400, 404, 410])

/** Statistics Finland's variable and value for the point figure. */
const POINT_FIGURE = 'khi-pisteluku'

export interface IndexSourceEnv {
  INDEX_SOURCE: string
}

/** The query for the latest `months` months, or for every month. */
function queryFor(months: number | undefined) {
  return {
    query: [
      {
        code: 'contentscode',
        selection: { filter: 'item', values: [POINT_FIGURE] },
      },
      {
        code: 'timeperiod_m',
        selection:
          months === undefined
            ? { filter: 'all', values: ['*'] }
            : { filter: 'top', values: [String(months)] },
      },
    ],
    response: { format: 'json-stat2' },
  }
}

export function createStatfinSource(options: {
  fetch?: typeof fetch
  timeoutMs?: number
}): IndexSource {
  // Called through a closure: Workers throws "Illegal invocation" when the
  // global fetch is called detached from its receiver.
  const doFetch =
    options.fetch ??
    ((input: RequestInfo | URL, init?: RequestInit) => fetch(input, init))
  const timeoutMs = options.timeoutMs ?? STATFIN_TIMEOUT_MS
  return {
    cached: true,
    async read(_series: IndexSeries, months?: number) {
      let response: Response
      try {
        response = await doFetch(STATFIN_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(queryFor(months)),
          signal: AbortSignal.timeout(timeoutMs),
        })
      } catch (cause) {
        throw new IndexError(
          'unavailable',
          'Could not reach Statistics Finland',
          {
            cause,
          },
        )
      }
      if (!response.ok) {
        throw new IndexError(
          TABLE_CHANGED.has(response.status) ? 'invalid' : 'unavailable',
          `Statistics Finland responded ${String(response.status)}`,
        )
      }
      // Read before it is parsed: the timeout covers the body too, and an
      // answer that was cut off says nothing about its shape.
      let body: string
      try {
        body = await response.text()
      } catch (cause) {
        throw new IndexError(
          'unavailable',
          "Could not read Statistics Finland's answer",
          { cause },
        )
      }
      let answer: unknown
      try {
        answer = JSON.parse(body)
      } catch (cause) {
        throw new IndexError(
          'invalid',
          'Statistics Finland sent an unreadable answer',
          { cause },
        )
      }
      return readJsonStat(answer)
    },
  }
}

/**
 * The committed figures. With `failing` every read fails as `unavailable`:
 * the browser test of figures that can't be read.
 */
export function createFixedSource(options: { failing?: boolean }): IndexSource {
  return {
    cached: false,
    read(_series: IndexSeries, months?: number): Promise<IndexFigure[]> {
      if (options.failing === true) {
        return Promise.reject(
          new IndexError('unavailable', 'The fixed source was told to fail'),
        )
      }
      return Promise.resolve(
        months === undefined
          ? [...FIXED_FIGURES]
          : FIXED_FIGURES.slice(-months),
      )
    },
  }
}

export function createIndexSource(
  env: IndexSourceEnv,
  options: { failing?: boolean; fetch?: typeof fetch } = {},
): IndexSource {
  switch (env.INDEX_SOURCE) {
    case 'statfin':
      return createStatfinSource({ fetch: options.fetch })
    case 'fixed':
      return createFixedSource({ failing: options.failing })
    default:
      throw new Error(`Unknown INDEX_SOURCE "${env.INDEX_SOURCE}"`)
  }
}
