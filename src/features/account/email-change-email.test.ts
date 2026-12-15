import { describe, expect, test } from 'vitest'
import { supportAddress } from '#/lib/support'
import {
  currentAddressCodeEmail,
  emailChangedNoticeEmail,
  newAddressCodeEmail,
} from './email-change-email'

import type { Locale } from '#/paraglide/runtime.js'

const LOCALES: Locale[] = ['fi', 'sv', 'en']
const base = { appUrl: 'https://kotivalo.example' }

describe('The email change emails', () => {
  test.each(LOCALES)(
    'The code to the current address is in %s, with the code and the support address',
    (locale) => {
      const email = currentAddressCodeEmail({
        ...base,
        to: 'annika@example.com',
        code: '482913',
        locale,
      })

      expect(email.to).toBe('annika@example.com')
      expect(email.subject).toContain('482913')
      expect(email.text).toContain('\n\n482913\n\n')
      expect(email.html).toContain('>482913</p>')
      expect(email.html).toContain(`<html lang="${locale}">`)
      expect(email.text).toContain(supportAddress(locale))
    },
  )

  test.each(LOCALES)(
    'The notice (%s) names the new address and the support address, with no code or button',
    (locale) => {
      const email = emailChangedNoticeEmail({
        ...base,
        to: 'annika@example.com',
        newEmail: 'annika.uusi@example.com',
        locale,
      })

      expect(email.text).toContain('annika.uusi@example.com')
      expect(email.text).toContain(supportAddress(locale))
      expect(email.text).not.toMatch(/\d{6}/)
      expect(email.html).not.toContain('display:inline-block')
    },
  )
})

describe('Confirming the new email address', () => {
  test('The email to the new address names nobody', () => {
    for (const locale of LOCALES) {
      const email = newAddressCodeEmail({
        ...base,
        to: 'annika.usi@example.com',
        code: '482913',
        locale,
      })

      for (const text of [email.subject, email.text, email.html]) {
        expect(text).not.toContain('Annika')
        expect(text).not.toContain('annika@example.com')
      }
      expect(email.text).toContain('\n\n482913\n\n')
    }
  })
})
