import { describe, expect, test } from 'vitest'
import {
  signEvent,
  SIGNATURE_TOLERANCE_SECONDS,
  verifyEventSignature,
} from './signature'

const secret = 'whsec_test_secret'
const body = '{"type":"customer.subscription.updated"}'
const now = new Date(Date.UTC(2027, 0, 10, 12, 0, 0))
const seconds = now.getTime() / 1000

const verify = (header: string | null, at = now, key = secret) =>
  verifyEventSignature({ rawBody: body, header, secret: key, now: at })

describe('verifyEventSignature', () => {
  test('accepts a signature made now', async () => {
    expect(await verify(await signEvent(body, secret, seconds))).toBe(true)
  })

  test('accepts one made just within the tolerance', async () => {
    const header = await signEvent(
      body,
      secret,
      seconds - SIGNATURE_TOLERANCE_SECONDS,
    )
    expect(await verify(header)).toBe(true)
  })

  test('refuses one made 6 minutes ago', async () => {
    const header = await signEvent(body, secret, seconds - 6 * 60)
    expect(await verify(header)).toBe(false)
  })

  test('refuses one from the future beyond the tolerance', async () => {
    const header = await signEvent(body, secret, seconds + 6 * 60)
    expect(await verify(header)).toBe(false)
  })

  test('refuses another secret', async () => {
    const header = await signEvent(body, 'whsec_other', seconds)
    expect(await verify(header)).toBe(false)
  })

  test('refuses a changed body', async () => {
    const header = await signEvent('{"type":"other"}', secret, seconds)
    expect(await verify(header)).toBe(false)
  })

  test('accepts any one of several v1 signatures', async () => {
    const good = await signEvent(body, secret, seconds)
    const old = await signEvent(body, 'whsec_old', seconds)
    const [t, v1] = good.split(',') as [string, string]
    const [, oldV1] = old.split(',') as [string, string]
    expect(await verify(`${t},${oldV1},${v1}`)).toBe(true)
  })

  test('ignores a v0 signature', async () => {
    const good = await signEvent(body, secret, seconds)
    const [t, v1] = good.split(',') as [string, string]
    expect(await verify(`${t},v0=${v1.slice(3)}`)).toBe(false)
  })

  test.each([
    null,
    '',
    'garbage',
    't=abc,v1=00',
    't=1,v1=zz',
    `t=${String(seconds)}`,
    `v1=00ff`,
  ])('refuses a malformed header %j', async (header) => {
    expect(await verify(header)).toBe(false)
  })

  test('refuses everything without a secret', async () => {
    const header = await signEvent(body, secret, seconds)
    expect(await verify(header, now, '')).toBe(false)
  })
})
