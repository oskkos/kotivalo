// The monitor's alert issues over GitHub's REST API, with the workflow's
// GITHUB_TOKEN (permission `issues: write`).
import type { Action, OpenIssue } from './decide.ts'

export const ALERT_LABEL = 'alert'
const PER_PAGE = 100

export interface GitHub {
  listOpenAlerts(): Promise<OpenIssue[]>
  create(issue: { title: string; body: string }): Promise<number>
  edit(number: number, issue: { title: string; body: string }): Promise<void>
  comment(number: number, body: string): Promise<void>
  close(number: number): Promise<void>
}

export class GitHubError extends Error {
  readonly status: number
  constructor(status: number, what: string) {
    super(`GitHub answered ${String(status)} to ${what}`)
    this.status = status
  }
}

export function gitHub(options: {
  fetch: typeof fetch
  token: string
  /** `owner/name`, GITHUB_REPOSITORY. */
  repository: string
}): GitHub {
  const base = `https://api.github.com/repos/${options.repository}`

  async function request(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<unknown> {
    const response = await options.fetch(`${base}${path}`, {
      method,
      headers: {
        accept: 'application/vnd.github+json',
        authorization: `Bearer ${options.token}`,
        'x-github-api-version': '2022-11-28',
        'user-agent': 'kotivalo-monitor',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (!response.ok) {
      await response.body?.cancel()
      throw new GitHubError(response.status, `${method} ${path.split('?')[0]}`)
    }
    return response.json()
  }

  return {
    async listOpenAlerts() {
      const issues: OpenIssue[] = []
      for (let page = 1; ; page++) {
        const query = new URLSearchParams({
          labels: ALERT_LABEL,
          state: 'open',
          per_page: String(PER_PAGE),
          page: String(page),
        })
        const batch = (await request('GET', `/issues?${query.toString()}`)) as {
          number: number
          body?: string | null
          pull_request?: unknown
        }[]
        for (const issue of batch) {
          if (!issue.pull_request) {
            issues.push({ number: issue.number, body: issue.body ?? '' })
          }
        }
        if (batch.length < PER_PAGE) {
          return issues
        }
      }
    },
    // Only the title and the body: an action's own fields would reach
    // GitHub too, and `type` there is the issue type (422 for `open`).
    async create({ title, body }) {
      const created = (await request('POST', '/issues', {
        title,
        body,
        labels: [ALERT_LABEL],
      })) as { number: number }
      return created.number
    },
    async edit(number, { title, body }) {
      await request('PATCH', `/issues/${String(number)}`, { title, body })
    },
    async comment(number, body) {
      await request('POST', `/issues/${String(number)}/comments`, { body })
    },
    async close(number) {
      await request('PATCH', `/issues/${String(number)}`, {
        state: 'closed',
        state_reason: 'completed',
      })
    },
  }
}

async function apply(github: GitHub, action: Action) {
  switch (action.type) {
    case 'open': {
      const number = await github.create(action)
      return `opened #${String(number)}`
    }
    case 'update':
      await github.edit(action.number, action)
      return `updated #${String(action.number)}`
    case 'close':
      // Closed first: a comment that then fails is lost, while one posted
      // before a failed close would be posted again every hour.
      await github.close(action.number)
      await github.comment(action.number, action.comment)
      return `closed #${String(action.number)}`
  }
}

/**
 * Every action, one after another: one that GitHub refuses does not stop
 * the others. What each did, per kind, and the kinds that failed with
 * GitHub's status only: `no response` when the request failed (fetch
 * throws a TypeError), `unexpected` for anything else.
 */
export async function applyActions(github: GitHub, actions: readonly Action[]) {
  const done = new Map<string, string>()
  const failures: { kind: string; reason: string }[] = []
  for (const action of actions) {
    try {
      done.set(action.kind, await apply(github, action))
    } catch (error) {
      const reason =
        error instanceof GitHubError
          ? `status ${String(error.status)}`
          : error instanceof TypeError
            ? 'no response'
            : 'unexpected'
      done.set(action.kind, `failed to ${action.type} (${reason})`)
      failures.push({ kind: action.kind, reason })
    }
  }
  return { done, failures }
}
