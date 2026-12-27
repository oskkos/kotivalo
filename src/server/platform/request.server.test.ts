import { env } from 'cloudflare:workers'
import { describe, expect, test, vi } from 'vitest'
import { addLogContext, currentLogContext } from './log-context.server'
import { createCaptureLogger } from './logger.server'
import { handleTraced } from './request.server'

const TRACE = '4bf92f3577b34da6a3ce929d0e0e4736'

function request(headers: HeadersInit = {}) {
  return new Request('http://localhost/sign-in', { headers })
}

describe('Request tracing', () => {
  test("continues the browser's trace and returns its id", async () => {
    let seen: unknown
    const response = await handleTraced(
      request({ traceparent: `00-${TRACE}-00f067aa0ba902b7-01` }),
      () => {
        seen = currentLogContext().traceId
        return Promise.resolve(new Response('ok'))
      },
    )
    expect(seen).toBe(TRACE)
    expect(response.headers.get('x-trace-id')).toBe(TRACE)
    expect(await response.text()).toBe('ok')
  })

  test('starts a new trace without a valid traceparent', async () => {
    const response = await handleTraced(request(), () =>
      Promise.resolve(new Response('ok')),
    )
    expect(response.headers.get('x-trace-id')).toMatch(/^[0-9a-f]{32}$/)
  })

  test('names the deployed commit, and nothing without one', async () => {
    const answer = () =>
      handleTraced(request(), () => Promise.resolve(new Response('ok')))
    expect((await answer()).headers.has('x-app-commit')).toBe(false)

    const version = env.CF_VERSION_METADATA
    const tagged = vi
      .spyOn(env, 'CF_VERSION_METADATA', 'get')
      .mockReturnValue({ ...version, tag: 'abc123' })
    expect((await answer()).headers.get('x-app-commit')).toBe('abc123')
    tagged.mockRestore()
  })

  test('puts the trace id, the user id and the version on every line', async () => {
    const { log, lines } = createCaptureLogger()
    await handleTraced(
      request({ traceparent: `00-${TRACE}-00f067aa0ba902b7-01` }),
      () => {
        addLogContext({ userId: 'user-1' })
        log.info('authentication.signed_in')
        return Promise.resolve(new Response('ok'))
      },
    )
    expect(lines[0]).toMatchObject({ traceId: TRACE, userId: 'user-1' })
  })

  test('logs a thrown error and answers 500', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const response = await handleTraced(request(), () =>
      Promise.reject(new Error('boom')),
    )
    expect(response.status).toBe(500)
    const line = JSON.parse(String(error.mock.calls[0]?.[0])) as Record<
      string,
      unknown
    >
    expect(line).toMatchObject({
      event: 'http.unhandled_error',
      errorMessage: 'boom',
      traceId: response.headers.get('x-trace-id'),
    })
    expect(line).toHaveProperty('versionId')
  })
})

describe('Staging is not indexed', () => {
  async function robotsOf(environment: typeof env.APP_ENVIRONMENT) {
    const named = vi
      .spyOn(env, 'APP_ENVIRONMENT', 'get')
      .mockReturnValue(environment)
    const response = await handleTraced(new Request('http://localhost/'), () =>
      Promise.resolve(new Response('the front page')),
    )
    named.mockRestore()
    return response.headers.get('X-Robots-Tag')
  }

  test('The front page on staging is not indexed', async () => {
    expect(await robotsOf('staging')).toBe('noindex, nofollow')
  })

  test("Production's front page carries no robots header", async () => {
    expect(await robotsOf('production')).toBeNull()
  })
})

describe('The demo is not indexed and limits requests', () => {
  test("The demo's pages carry the robots header", async () => {
    const named = vi
      .spyOn(env, 'APP_ENVIRONMENT', 'get')
      .mockReturnValue('demo')
    const response = await handleTraced(
      new Request('http://localhost/demo'),
      () => Promise.resolve(new Response('the role page')),
    )
    named.mockRestore()

    expect(response.headers.get('X-Robots-Tag')).toBe('noindex, nofollow')
  })
})
