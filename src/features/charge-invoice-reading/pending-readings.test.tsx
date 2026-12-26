import { beforeEach, describe, expect, test, vi } from 'vitest'
import { followReading, pendingReading } from './pending-readings'

const attach = vi.hoisted(() => vi.fn())
vi.mock('./functions', () => ({ attachReading: attach }))
vi.mock('#/lib/client-log', () => ({
  clientLog: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}))

const request = { propertyId: 'flat', documentId: 'doc' }

beforeEach(() => {
  attach.mockReset()
})

describe("Saving before a paper's reading has come", () => {
  test('a reading that comes is attached to its document once', async () => {
    attach.mockResolvedValue({ ok: true, stored: true, hasReading: true })
    let finish: (result: { ok: true; sealed: string }) => void = () => {
      // Replaced when the promise below is made.
    }
    const reading = new Promise<{ ok: true; sealed: string }>((resolve) => {
      finish = resolve
    })

    followReading({ ...request, reading })
    const outcome = pendingReading('doc')
    expect(outcome).toBeDefined()
    expect(attach).not.toHaveBeenCalled()
    finish({ ok: true, sealed: 'sealed text' })

    expect(await outcome).toEqual({ name: 'attached' })
    expect(attach).toHaveBeenCalledTimes(1)
    expect(attach).toHaveBeenCalledWith({
      data: { propertyId: 'flat', documentId: 'doc', reading: 'sealed text' },
    })
  })

  test('the entry goes when the outcome is known', async () => {
    attach.mockResolvedValue({ ok: true, stored: true, hasReading: true })
    followReading({
      ...request,
      reading: Promise.resolve({ ok: true, sealed: 's' }),
    })

    await pendingReading('doc')

    expect(pendingReading('doc')).toBeUndefined()
  })

  test('a reading that failed gives its status and attaches nothing', async () => {
    followReading({
      ...request,
      reading: Promise.resolve({ ok: false, status: { name: 'too_large' } }),
    })

    expect(await pendingReading('doc')).toEqual({ name: 'too_large' })
    expect(attach).not.toHaveBeenCalled()
  })

  test('a reading that could not be attached gives the failed status', async () => {
    attach.mockRejectedValue(new Error('offline'))
    followReading({
      ...request,
      reading: Promise.resolve({ ok: true, sealed: 's' }),
    })

    expect(await pendingReading('doc')).toEqual({ name: 'failed' })
  })

  test('a document that already has a reading shows it, not a failure', async () => {
    attach.mockResolvedValue({ ok: true, stored: false, hasReading: true })
    followReading({
      ...request,
      reading: Promise.resolve({ ok: true, sealed: 's' }),
    })

    expect(await pendingReading('doc')).toEqual({ name: 'attached' })
  })

  test('a reading the server did not store gives the failed status', async () => {
    attach.mockResolvedValue({ ok: true, stored: false, hasReading: false })
    followReading({
      ...request,
      reading: Promise.resolve({ ok: true, sealed: 's' }),
    })

    expect(await pendingReading('doc')).toEqual({ name: 'failed' })
  })

  test('another document has no pending reading', () => {
    expect(pendingReading('other')).toBeUndefined()
  })
})
