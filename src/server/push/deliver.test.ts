import { describe, expect, it, vi } from 'vitest'
import { deliverToDevices, type PushDevice } from './deliver'
import { PushError, type PushFailure, type PushMessage } from './message'

const device = (id: string): PushDevice => ({
  id,
  endpoint: `https://push.example/${id}`,
  p256dh: 'p',
  auth: 'a',
})

const message: Omit<PushMessage, 'to'> = {
  payload: '{}',
  ttlSeconds: 60,
  topic: 'topic',
  urgency: 'normal',
}

describe('deliverToDevices', () => {
  it('sends the message to every device and counts the accepted ones', async () => {
    const send = vi.fn().mockResolvedValue(undefined)
    const result = await deliverToDevices(
      send,
      [device('a'), device('b')],
      message,
    )
    expect(result).toEqual({ delivered: 2, gone: [], failures: [] })
    expect(send).toHaveBeenCalledWith({ ...message, to: device('a') })
    expect(send).toHaveBeenCalledWith({ ...message, to: device('b') })
  })

  it('collects a gone device and goes on to the next', async () => {
    const send = vi
      .fn()
      .mockRejectedValueOnce(new PushError('gone', 'gone'))
      .mockResolvedValueOnce(undefined)
    const result = await deliverToDevices(
      send,
      [device('a'), device('b')],
      message,
    )
    expect(result).toEqual({ delivered: 1, gone: ['a'], failures: [] })
  })

  it.each<Exclude<PushFailure, 'gone'>>([
    'rate_limited',
    'unavailable',
    'rejected',
    'unauthorized',
  ])('reports a %s failure', async (failure) => {
    const send = vi.fn().mockRejectedValue(new PushError(failure, failure))
    const result = await deliverToDevices(send, [device('a')], message)
    expect(result).toEqual({ delivered: 0, gone: [], failures: [{ failure }] })
  })

  it('counts an error that is not a PushError as unavailable', async () => {
    const send = vi.fn().mockRejectedValue(new TypeError('network'))
    const result = await deliverToDevices(send, [device('a')], message)
    expect(result.failures).toEqual([{ failure: 'unavailable' }])
  })

  it('does nothing for no devices', async () => {
    const send = vi.fn()
    expect(await deliverToDevices(send, [], message)).toEqual({
      delivered: 0,
      gone: [],
      failures: [],
    })
    expect(send).not.toHaveBeenCalled()
  })
})
