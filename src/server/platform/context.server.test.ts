import { describe, expect, test } from 'vitest'
import { clientIp } from './context.server'
import { testHooksOpen } from './mailer.server'

describe('clientIp', () => {
  const headers = new Headers({
    'cf-connecting-ip': '203.0.113.5',
    'x-test-client-ip': '198.51.100.7',
  })

  test('uses the address Cloudflare sets', () => {
    expect(clientIp(headers, false)).toBe('203.0.113.5')
  })

  test('lets tests choose the address only where the test hooks are open', () => {
    expect(clientIp(headers, true)).toBe('198.51.100.7')
  })

  test('is "unknown" without either header', () => {
    expect(clientIp(new Headers(), true)).toBe('unknown')
  })
})

describe('testHooksOpen', () => {
  test.each([
    ['capture', true],
    ['outbox', true],
    ['resend', false],
  ])('with %s: %s', (EMAIL_TRANSPORT, open) => {
    expect(testHooksOpen({ EMAIL_TRANSPORT })).toBe(open)
  })
})

describe('The test hooks are open only where no email is sent', () => {
  // The other hooks are in test-inbox.server.test.ts.
  test('The client IP header is ignored in production', () => {
    const headers = new Headers({
      'cf-connecting-ip': '203.0.113.5',
      'x-test-client-ip': '198.51.100.7',
    })
    const ipWith = (EMAIL_TRANSPORT: string) =>
      clientIp(headers, testHooksOpen({ EMAIL_TRANSPORT }))

    expect(ipWith('resend')).toBe('203.0.113.5')
    expect(ipWith('outbox')).toBe('198.51.100.7')
  })
})
