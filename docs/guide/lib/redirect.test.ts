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

  test('A path that already has the language', () => {
    expect(redirectTarget('https://guide.kotivalo.app/en/vakuus/')).toBe(
      'https://ohje.kotivalo.app/en/vakuus/',
    )
    expect(redirectTarget('https://hjalp.kotivalo.app/sv')).toBe(
      'https://ohje.kotivalo.app/sv/',
    )
    // Only a whole folder: a page whose name starts with the letters stays.
    expect(redirectTarget('https://guide.kotivalo.app/envelope/')).toBe(
      'https://ohje.kotivalo.app/en/envelope/',
    )
  })

  test('Another host', () => {
    expect(redirectTarget('https://kotivalo-guide-redirect.workers.dev/')).toBe(
      null,
    )
    expect(redirectTarget('https://ohje.kotivalo.app/')).toBe(null)
  })
})
