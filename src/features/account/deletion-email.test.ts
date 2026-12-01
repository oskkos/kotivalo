import { describe, expect, test } from 'vitest'
import { deletionCodeEmail } from './deletion-email'

describe('deletionCodeEmail', () => {
  test.each([
    [
      'fi',
      '482913 on Kotivalo-tilisi poistokoodi',
      'Koodi on voimassa 10 minuuttia.',
      'Tilisi pysyy ennallaan',
    ],
    [
      'sv',
      '482913 är koden för att radera ditt Kotivalo-konto',
      'Koden gäller i 10 minuter.',
      'Ditt konto finns kvar',
    ],
    [
      'en',
      '482913 is your code for deleting your Kotivalo account',
      'The code is valid for 10 minutes.',
      'Your account stays as it is',
    ],
  ] as const)('is written in %s', (locale, subject, validity, ignore) => {
    const email = deletionCodeEmail({
      to: 'annika@example.com',
      code: '482913',
      locale,
      appUrl: 'https://kotivalo.example',
    })

    expect(email.to).toBe('annika@example.com')
    expect(email.subject).toBe(subject)
    expect(email.text).toContain('\n\n482913\n\n')
    expect(email.html).toContain('>482913</p>')
    expect(email.text).toContain(validity)
    expect(email.text).toContain(ignore)
    expect(email.html).toContain(`<html lang="${locale}">`)
  })
})
