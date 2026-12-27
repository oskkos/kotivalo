import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { CLIENT_LOG_BATCH, clientLog, flushClientLog } from './client-log'

const fetchMock = vi.fn(() =>
  Promise.resolve(new Response(null, { status: 204 })),
)

function sentBodies() {
  return fetchMock.mock.calls.map(
    (call) =>
      JSON.parse(
        (call as unknown as [string, RequestInit])[1].body as string,
      ) as {
        traceId: string
        events: {
          level: string
          event: string
          path: string
          error?: { message: string }
        }[]
      },
  )
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  flushClientLog()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  fetchMock.mockClear()
})

describe('clientLog', () => {
  test('sends an error at once, with the page trace and path', () => {
    clientLog.error(
      'authentication.verify_failed',
      { step: 'code' },
      new Error('boom'),
    )

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/log',
      expect.objectContaining({ method: 'POST', keepalive: true }),
    )
    const body = sentBodies().at(0)
    expect(body?.traceId).toMatch(/^[0-9a-f]{32}$/)
    expect(body?.events[0]).toMatchObject({
      level: 'error',
      event: 'authentication.verify_failed',
      path: '/',
      fields: { step: 'code' },
      error: { name: 'Error', message: 'boom' },
    })
  })

  test('batches other lines and sends them after a moment', () => {
    clientLog.info('app.page_shown')
    clientLog.warn('app.slow_request', { ms: 3000 })
    expect(fetchMock).not.toHaveBeenCalled()

    vi.advanceTimersByTime(5000)

    expect(sentBodies().map((b) => b.events.length)).toEqual([2])
  })

  test(`sends at most ${String(CLIENT_LOG_BATCH)} lines per request`, () => {
    for (let i = 0; i < CLIENT_LOG_BATCH * 2 + 1; i++) {
      clientLog.info('app.page_shown')
    }
    flushClientLog()
    expect(sentBodies().map((b) => b.events.length)).toEqual([
      CLIENT_LOG_BATCH,
      CLIENT_LOG_BATCH,
      1,
    ])
  })

  test('the same page keeps the same trace', () => {
    clientLog.error('app.uncaught_error')
    clientLog.error('app.uncaught_error')
    const [first, second] = sentBodies().map((b) => b.traceId)
    expect(first).toBe(second)
  })
})

describe('Telling the user when the connection fails', () => {
  test('A connection failure is logged as a warning', () => {
    clientLog.error(
      'property.save_failed',
      { step: 'save' },
      new TypeError('Failed to fetch'),
    )
    // Warnings are batched: nothing goes out at once.
    expect(fetchMock).not.toHaveBeenCalled()

    flushClientLog()
    expect(sentBodies().at(0)?.events[0]).toMatchObject({
      level: 'warn',
      event: 'property.save_failed',
      fields: { step: 'save', network: true },
      error: { name: 'TypeError', message: 'Failed to fetch' },
    })
  })
})

describe('A refused change leads to a free account', () => {
  test('a call the demo refused is not logged', () => {
    clientLog.error(
      'transaction.save_failed',
      {},
      new Response(null, {
        status: 403,
        headers: { 'x-demo-refused': 'change' },
      }),
    )
    flushClientLog()

    expect(fetchMock).not.toHaveBeenCalled()
  })
})
