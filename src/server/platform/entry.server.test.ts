import { env } from 'cloudflare:workers'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { MAX_REQUEST_BYTES } from './body.server'
import { handleRequest } from './entry.server'

afterEach(() => {
  vi.restoreAllMocks()
})

function visit(init?: RequestInit) {
  const app = vi.fn(() => Promise.resolve(new Response('the page')))
  const request = new Request('http://localhost/api/test/outbox', init)
  return { app, response: handleRequest(request, app) }
}

describe('Only the owner reaches staging', () => {
  // The whole chain src/server.ts runs; the check is in access.server.test.ts.
  test('A request without an Access token is refused', async () => {
    vi.spyOn(env, 'APP_ENVIRONMENT', 'get').mockReturnValue('staging')
    const { app, response } = visit()

    expect((await response).status).toBe(403)
    expect((await response).headers.get('X-Robots-Tag')).toBe(
      'noindex, nofollow',
    )
    expect(app).not.toHaveBeenCalled()
  })
})

describe('handleRequest', () => {
  test('traces the request and hands it to the app', async () => {
    const { app, response } = visit()
    expect(await (await response).text()).toBe('the page')
    expect((await response).headers.has('x-trace-id')).toBe(true)
    expect(app).toHaveBeenCalledOnce()
  })

  test('refuses a body over the limit before the app', async () => {
    const { app, response } = visit({
      method: 'POST',
      body: new Uint8Array(MAX_REQUEST_BYTES + 1),
    })
    expect((await response).status).toBe(413)
    expect(app).not.toHaveBeenCalled()
  })
})
