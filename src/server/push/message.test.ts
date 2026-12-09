import { describe, expect, test } from 'vitest'
import { PushError, failureOfStatus } from './message'

describe('failureOfStatus', () => {
  test.each([
    [404, 'gone'],
    [410, 'gone'],
    [429, 'rate_limited'],
    [401, 'unauthorized'],
    [403, 'unauthorized'],
    [500, 'unavailable'],
    [503, 'unavailable'],
    [400, 'rejected'],
    [413, 'rejected'],
    [418, 'rejected'],
  ])('status %i is %s', (status, failure) => {
    expect(failureOfStatus(status)).toBe(failure)
  })

  test('a PushError carries its failure', () => {
    const error = new PushError('gone', 'The subscription is gone')
    expect(error.failure).toBe('gone')
    expect(error).toBeInstanceOf(Error)
  })
})
