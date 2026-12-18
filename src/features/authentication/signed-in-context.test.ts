import { isRedirect } from '@tanstack/react-router'
import { describe, expect, test } from 'vitest'
import { signedInContext } from './signed-in-context'

const user = { name: 'Annika', localeReset: false, termsAccepted: true }

function redirectOf(run: () => unknown) {
  try {
    run()
  } catch (thrown) {
    if (isRedirect(thrown)) {
      return thrown.options
    }
    throw thrown
  }
  return null
}

describe('Pages for signed-in users only', () => {
  test('A signed-in user passes with their context', () => {
    expect(signedInContext(user, { pathname: '/', href: '/' })).toEqual({
      user,
    })
  })

  test('A reset language reloads the page', () => {
    const thrown = redirectOf(() =>
      signedInContext(
        { ...user, localeReset: true },
        { pathname: '/', href: '/' },
      ),
    )
    expect(thrown).toMatchObject({ href: '/', reloadDocument: true })
  })

  test('A user without a name goes to /welcome', () => {
    const thrown = redirectOf(() =>
      signedInContext({ ...user, name: '' }, { pathname: '/', href: '/' }),
    )
    expect(thrown).toMatchObject({
      to: '/welcome',
      search: { redirect: '/' },
    })
  })

  test('A user without a name stays on /welcome', () => {
    const context = signedInContext(
      { ...user, name: '', termsAccepted: false },
      { pathname: '/welcome', href: '/welcome' },
    )
    expect(context.user.name).toBe('')
  })

  test('A user who has not accepted the terms goes to /accept-terms', () => {
    const thrown = redirectOf(() =>
      signedInContext(
        { ...user, termsAccepted: false },
        { pathname: '/statistics', href: '/statistics' },
      ),
    )
    expect(thrown).toMatchObject({
      to: '/accept-terms',
      search: { redirect: '/statistics' },
    })
  })

  test.each(['/accept-terms', '/account', '/account/delete', '/account/email'])(
    'The terms-free page %s stays open without accepting the terms',
    (pathname) => {
      expect(
        redirectOf(() =>
          signedInContext(
            { ...user, termsAccepted: false },
            { pathname, href: pathname },
          ),
        ),
      ).toBeNull()
    },
  )
})
