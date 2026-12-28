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

/** Only production's zone has the `www.` redirect. */
export const hasWww = (origin: string) =>
  new URL(origin).hostname === 'kotivalo.app'

/**
 * Does `www.` redirect permanently to the bare origin? The redirect is a rule
 * in the Cloudflare zone, not in this repository, and the front page's
 * canonical URL comes from the request's origin: without the rule, `www.`
 * would serve an indexable copy (openspec: front-page). Not the new
 * version's fault, so it never changes the verdict.
 */
export async function checkWwwRedirect(
  origin: string,
  request: typeof fetch = fetch,
): Promise<{ ok: boolean; status?: number; location?: string }> {
  const bare = new URL(origin)
  const www = new URL(origin)
  www.hostname = `www.${bare.hostname}`
  try {
    const response = await request(www, {
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    })
    await response.body?.cancel()
    const location = response.headers.get('location') ?? undefined
    const target = location === undefined ? undefined : new URL(location, www)
    return {
      ok:
        (response.status === 301 || response.status === 308) &&
        target?.hostname === bare.hostname,
      status: response.status,
      location,
    }
  } catch {
    return { ok: false }
  }
}

/** Only the demo opens a flat's pages without signing in. */
export const isDemoOrigin = (origin: string) =>
  new URL(origin).hostname === 'demo.kotivalo.app'

const FLAT_LINK =
  /href="\/properties\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})"/

/**
 * Does a flat's documents page open in the demo? The public pages answered
 * while every documents page was a 500, because the demo has no secrets: a
 * fault that shows only where the app is deployed. Gives what is wrong, or
 * undefined.
 */
export async function checkDemoDocuments(
  origin: string,
  request: typeof fetch = fetch,
): Promise<string | undefined> {
  const open = (path: string) =>
    request(new URL(path, origin), {
      headers: { cookie: 'kotivalo_demo=annika' },
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    })
  try {
    const list = await open('/')
    const id = FLAT_LINK.exec(await list.text())?.[1]
    if (list.status !== 200 || id === undefined) {
      return `the flats list has no flat to open (status ${String(list.status)})`
    }
    const path = `/properties/${id}/documents`
    const documents = await open(path)
    await documents.body?.cancel()
    return documents.status === 200
      ? undefined
      : `${path} answered ${String(documents.status)}, not 200`
  } catch (error) {
    return `no response (${String(error)})`
  }
}
