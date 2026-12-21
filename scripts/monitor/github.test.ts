import { describe, expect, test, vi } from 'vitest'
import { gitHub, GitHubError } from './github'

function client(responses: Response[]) {
  const request = vi.fn<typeof fetch>(() =>
    Promise.resolve(responses.shift() ?? Response.json({})),
  )
  return {
    request,
    github: gitHub({
      fetch: request,
      token: 'token',
      repository: 'oskkos/kotivalo',
    }),
    sent: () =>
      request.mock.calls.map(([url, init]) => ({
        url: typeof url === 'string' ? url : '',
        method: init?.method,
        body:
          typeof init?.body === 'string'
            ? (JSON.parse(init.body) as unknown)
            : undefined,
      })),
  }
}

describe('the GitHub client', () => {
  test('lists the open alert issues page by page, without pull requests', async () => {
    const full = Array.from({ length: 100 }, (_, i) => ({
      number: i + 1,
      body: `b${String(i)}`,
    }))
    const { github, sent } = client([
      Response.json(full),
      Response.json([
        { number: 101, body: null },
        { number: 102, body: 'x', pull_request: {} },
      ]),
    ])
    const issues = await github.listOpenAlerts()
    expect(issues).toHaveLength(101)
    expect(issues.at(-1)).toEqual({ number: 101, body: '' })
    expect(sent().map((r) => r.url)).toEqual([
      'https://api.github.com/repos/oskkos/kotivalo/issues?labels=alert&state=open&per_page=100&page=1',
      'https://api.github.com/repos/oskkos/kotivalo/issues?labels=alert&state=open&per_page=100&page=2',
    ])
  })

  test('opens, edits, comments on and closes an issue', async () => {
    const { github, sent, request } = client([Response.json({ number: 42 })])
    expect(await github.create({ title: 'T', body: 'B' })).toBe(42)
    await github.edit(42, { title: 'T', body: 'B2' })
    await github.comment(42, 'Recovered')
    await github.close(42)
    expect(sent()).toEqual([
      {
        url: 'https://api.github.com/repos/oskkos/kotivalo/issues',
        method: 'POST',
        body: { title: 'T', body: 'B', labels: ['alert'] },
      },
      {
        url: 'https://api.github.com/repos/oskkos/kotivalo/issues/42',
        method: 'PATCH',
        body: { title: 'T', body: 'B2' },
      },
      {
        url: 'https://api.github.com/repos/oskkos/kotivalo/issues/42/comments',
        method: 'POST',
        body: { body: 'Recovered' },
      },
      {
        url: 'https://api.github.com/repos/oskkos/kotivalo/issues/42',
        method: 'PATCH',
        body: { state: 'closed', state_reason: 'completed' },
      },
    ])
    expect(request.mock.calls[0][1]?.headers).toMatchObject({
      authorization: 'Bearer token',
      accept: 'application/vnd.github+json',
    })
  })

  test('a refused request throws with its status only', async () => {
    const { github } = client([
      new Response('Bad credentials', { status: 401 }),
    ])
    const error = await github.listOpenAlerts().catch((e: unknown) => e)
    expect(error).toBeInstanceOf(GitHubError)
    expect((error as GitHubError).status).toBe(401)
    expect((error as GitHubError).message).toBe(
      'GitHub answered 401 to GET /issues',
    )
  })
})
