import { describe, expect, test } from 'vitest'
import { backTarget } from './back-target'

describe('backTarget', () => {
  test.each([
    [undefined, '/sign-in'],
    ['/account', '/account'],
    ['/sign-in', '/sign-in'],
    ['/welcome', '/welcome'],
    ['/welcome?redirect=%2Fproperties', '/welcome?redirect=%2Fproperties'],
    [
      '/accept-terms?redirect=%2Fproperties%2Fnew',
      '/accept-terms?redirect=%2Fproperties%2Fnew',
    ],
    ['https://evil.example', '/'],
    ['//evil.example', '/'],
    ['/welcomex', '/welcomex'],
  ])('%s goes to %s', (from, expected) => {
    expect(backTarget(from)).toBe(expected)
  })
})
