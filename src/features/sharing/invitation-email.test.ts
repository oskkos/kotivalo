import { describe, expect, test } from 'vitest'
import { invitationEmail } from './invitation-email'

const options = {
  to: 'jussi@example.com',
  inviterName: 'Annika',
  inviterEmail: 'anna@example.com',
  appUrl: 'https://kotivalo.example',
  invitationId: 'i1',
} as const

describe('invitationEmail', () => {
  test('names the inviter and the address, links to the app', () => {
    const email = invitationEmail({ ...options, locale: 'fi' })

    expect(email.to).toBe('jussi@example.com')
    expect(email.subject).toBe('Sinulle on jaettu asunto Kotivalossa')
    expect(email.text).toContain(
      'Annika (anna@example.com) jakoi sinulle asunnon Kotivalossa',
    )
    expect(email.text).toContain(
      'Kirjaudu osoitteella jussi@example.com, niin näet kutsun',
    )
    expect(email.text).toContain('Kutsu on voimassa 30 päivää.')
    expect(email.text).toContain(
      'Avaa Kotivalo: https://kotivalo.example/?language=fi',
    )
    expect(email.html).toContain('href="https://kotivalo.example/?language=fi"')
    expect(email.idempotencyKey).toBe('invitation-i1')
  })

  test('escapes the inviter name in the HTML', () => {
    const email = invitationEmail({
      ...options,
      inviterName: '<b>Annika</b>',
      locale: 'fi',
    })
    expect(email.html).not.toContain('<b>Annika</b>')
    expect(email.html).toContain('&lt;b&gt;Annika&lt;/b&gt;')
  })

  test.each([
    ['sv', 'En bostad har delats med dig i Kotivalo', 'Öppna Kotivalo'],
    ['en', 'A flat has been shared with you in Kotivalo', 'Open Kotivalo'],
  ] as const)('is written in %s', (locale, subject, action) => {
    const email = invitationEmail({ ...options, locale })
    expect(email.subject).toBe(subject)
    expect(email.text).toContain(
      `${action}: https://kotivalo.example/?language=${locale}`,
    )
    expect(email.html).toContain(`<html lang="${locale}">`)
  })
})

describe('The support address in every email', () => {
  test("The invitation email shows the recipient's support address", () => {
    const email = invitationEmail({ ...options, locale: 'sv' })
    expect(
      email.text.endsWith('Frågor? Skriv till oss: support@kotivalo.app'),
    ).toBe(true)
  })
})
