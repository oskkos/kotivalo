import { describe, expect, test } from 'vitest'
import { redirectTarget, REDIRECT_STATUS } from './redirect.ts'

describe('Guide addresses in Swedish and English', () => {
  test('The English address', () => {
    expect(redirectTarget('https://guide.kotivalo.app/')).toBe(
      'https://ohje.kotivalo.app/en/',
    )
    expect(REDIRECT_STATUS).toBe(302)
  })

  test('The Swedish address with a page', () => {
    expect(redirectTarget('https://hjalp.kotivalo.app/vakuus/?x=1')).toBe(
      'https://ohje.kotivalo.app/sv/vakuus/?x=1',
    )
  })

  test('Another host', () => {
    expect(redirectTarget('https://kotivalo-guide-redirect.workers.dev/')).toBe(
      null,
    )
    expect(redirectTarget('https://ohje.kotivalo.app/')).toBe(null)
  })
})
