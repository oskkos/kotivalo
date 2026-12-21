import { describe, expect, test, vi } from 'vitest'
import { applyActions, gitHub, GitHubError } from './github'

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

describe('One alert issue per failure until it recovers', () => {
  test('a failed GitHub call does not stop the other actions', async () => {
    const { github, sent } = client([
      new Response('Validation Failed', { status: 422 }),
      Response.json({ number: 31 }),
      Response.json({}),
      Response.json({}),
    ])
    const { done, failures } = await applyActions(github, [
      { type: 'update', kind: 'errors', number: 30, title: 'E', body: 'B' },
      { type: 'open', kind: 'site', title: 'S', body: 'B' },
      { type: 'close', kind: 'job:cleanup', number: 29, comment: 'C' },
    ])
    expect(failures).toEqual([{ kind: 'errors', reason: 'status 422' }])
    expect([...done]).toEqual([
      ['errors', 'failed to update (status 422)'],
      ['site', 'opened #31'],
      ['job:cleanup', 'closed #29'],
    ])
    expect(sent().map((r) => r.method)).toEqual([
      'PATCH',
      'POST',
      'PATCH',
      'POST',
    ])
  })

  test('an action reaches GitHub as its title and body only', async () => {
    const { github, sent } = client([Response.json({ number: 31 })])
    await applyActions(github, [
      { type: 'open', kind: 'site', title: 'S', body: 'B' },
      { type: 'update', kind: 'errors', number: 30, title: 'E', body: 'B2' },
    ])
    expect(sent().map((r) => r.body)).toEqual([
      { title: 'S', body: 'B', labels: ['alert'] },
      { title: 'E', body: 'B2' },
    ])
  })

  test('a recovery comment is posted only once the issue is closed', async () => {
    const { github, sent } = client([
      new Response('Server Error', { status: 502 }),
    ])
    const { failures } = await applyActions(github, [
      { type: 'close', kind: 'site', number: 29, comment: 'C' },
    ])
    expect(failures).toEqual([{ kind: 'site', reason: 'status 502' }])
    expect(sent().map((r) => r.method)).toEqual(['PATCH'])
  })

  test('a failure without a status says whether GitHub answered', async () => {
    const failing = (error: Error) =>
      applyActions(
        {
          listOpenAlerts: () => Promise.resolve([]),
          create: () => Promise.reject(error),
          edit: () => Promise.resolve(),
          comment: () => Promise.resolve(),
          close: () => Promise.resolve(),
        },
        [{ type: 'open', kind: 'site', title: 'S', body: 'B' }],
      )
    expect((await failing(new TypeError('fetch failed'))).failures).toEqual([
      { kind: 'site', reason: 'no response' },
    ])
    expect(
      (await failing(new SyntaxError('Unexpected token'))).failures,
    ).toEqual([{ kind: 'site', reason: 'unexpected' }])
  })
})
