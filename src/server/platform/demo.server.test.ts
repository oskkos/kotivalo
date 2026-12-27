import { describe, expect, test } from 'vitest'
import { demoEmail, demoTag } from './demo.server'

const header = new Headers({ 'x-test-demo': 'a1' })

describe('demoTag', () => {
  test('is empty in the demo, whatever the header says', () => {
    const env = { APP_ENVIRONMENT: 'demo', EMAIL_TRANSPORT: 'off' }
    expect(demoTag(env, new Headers())).toBe('')
    expect(demoTag(env, header)).toBe('')
  })

  test('takes the header where the test hooks are open', () => {
    const env = { APP_ENVIRONMENT: 'local', EMAIL_TRANSPORT: 'capture' }
    expect(demoTag(env, header)).toBe('a1')
    expect(demoTag(env, new Headers())).toBeUndefined()
    expect(
      demoTag(env, new Headers({ 'x-test-demo': 'A b@c' })),
    ).toBeUndefined()
  })

  test('ignores the header in production', () => {
    const env = { APP_ENVIRONMENT: 'production', EMAIL_TRANSPORT: 'resend' }
    expect(demoTag(env, header)).toBeUndefined()
  })
})

describe('demoEmail', () => {
  test('tags a test’s people and not the demo’s', () => {
    expect(demoEmail('annika', '')).toBe('annika.demo@example.com')
    expect(demoEmail('oskari', 'a1')).toBe('oskari.demoa1@example.com')
  })
})
