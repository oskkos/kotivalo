import { describe, expect, test, vi } from 'vitest'
import { withChosenLanguage } from './chosen-language.server'

async function open(address: string, init?: RequestInit) {
  const app = vi.fn(() => Promise.resolve(new Response('the page')))
  const response = await withChosenLanguage(new Request(address, init), app)
  return { app, response }
}

describe('A language in the address', () => {
  test('is kept in the cookie, and the address opens without it', async () => {
    const { app, response } = await open(
      'https://kotivalo.example/sign-in?language=sv&redirect=%2Faccount',
    )

    expect(response.status).toBe(302)
    expect(response.headers.get('Location')).toBe(
      'https://kotivalo.example/sign-in?redirect=%2Faccount',
    )
    expect(response.headers.get('Set-Cookie')).toMatch(
      /^kotivalo_locale=sv; Path=\/; Max-Age=\d+; SameSite=Lax; Secure$/,
    )
    expect(app).not.toHaveBeenCalled()
  })

  test('never leads to another host', async () => {
    const { response } = await open(
      'https://kotivalo.example//evil.example/?language=en',
    )
    expect(response.headers.get('Location')).toBe(
      'https://kotivalo.example//evil.example/',
    )
  })

  test.each([
    ['https://kotivalo.example/', undefined],
    ['https://kotivalo.example/?language=de', undefined],
    ['https://kotivalo.example/?language=sv', { method: 'POST' }],
  ])('%s %o goes to the app as it is', async (address, init) => {
    const { app, response } = await open(address, init)
    expect(await response.text()).toBe('the page')
    expect(response.headers.has('Set-Cookie')).toBe(false)
    expect(app).toHaveBeenCalledOnce()
  })
})
