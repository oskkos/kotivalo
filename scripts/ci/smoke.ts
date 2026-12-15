// The check of production right after a deploy: do a few public pages answer,
// from the version that was just deployed? The Worker names its commit in the
// x-app-commit header (src/server/platform/request.server.ts).

const PATHS = ['/', '/sign-in', '/offline']

export interface PageCheck {
  path: string
  /** Undefined when the request got no response. */
  status?: number
  /** The answering version's commit; undefined when the Worker gave none. */
  commit?: string
}

/**
 * - `ok`: every page answers 200 from the new version.
 * - `broken`: the new version answers with an error, or no version answers
 *   and Cloudflare reports a server error. Worth rolling back.
 * - `unknown`: anything else, e.g. no connection, a bot check, or the old
 *   version still answering. Someone should look; nothing says the new
 *   version is at fault.
 */
export type Verdict = 'ok' | 'broken' | 'unknown'

export function verdict(checks: PageCheck[], commit: string): Verdict {
  if (checks.every((c) => c.status === 200 && c.commit === commit)) {
    return 'ok'
  }
  const broken = checks.some(
    (c) =>
      c.status !== undefined &&
      (c.commit === commit
        ? c.status !== 200
        : c.commit === undefined && c.status >= 500),
  )
  return broken ? 'broken' : 'unknown'
}

async function checkPage(
  origin: string,
  path: string,
  request: typeof fetch,
): Promise<PageCheck> {
  try {
    const response = await request(new URL(path, origin), {
      signal: AbortSignal.timeout(10_000),
    })
    await response.body?.cancel()
    return {
      path,
      status: response.status,
      commit: response.headers.get('x-app-commit') ?? undefined,
    }
  } catch {
    return { path }
  }
}

/**
 * Checks the pages until they are ok, and gives the last round's result after
 * `attempts` rounds: a new version takes a moment to reach every location.
 */
export async function smokeTest(
  origin: string,
  commit: string,
  options: {
    request?: typeof fetch
    attempts?: number
    waitMs?: number
  } = {},
): Promise<{ verdict: Verdict; checks: PageCheck[] }> {
  const { request = fetch, attempts = 12, waitMs = 5_000 } = options
  for (let attempt = 1; ; attempt++) {
    const checks = await Promise.all(
      PATHS.map((path) => checkPage(origin, path, request)),
    )
    const result = { verdict: verdict(checks, commit), checks }
    if (result.verdict === 'ok' || attempt >= attempts) {
      return result
    }
    await new Promise((resolve) => setTimeout(resolve, waitMs))
  }
}
