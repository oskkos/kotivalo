import { describe, expect, test } from 'vitest'
import { parseReasons, reasonsPage, type Messages } from './reasons.ts'

const file = {
  path: 'src/lib/reasons.ts',
  text: `
export type FieldReason =
  | 'email_invalid'
  | 'amount_invalid'

/** Shown as an alert. */
export type AlertReason = 'unexpected'

export type Reason = FieldReason | AlertReason
`,
}

const messages: Messages = {
  fi: {
    reason_amount_invalid: 'Tarkista summa | ja <yritä>.',
    reason_email_invalid: 'Tarkista osoite.',
    reason_unexpected: 'Yritä uudelleen.',
    reason_unexpected_title: 'Jokin meni vikaan',
  },
  sv: {
    reason_amount_invalid: 'Kontrollera beloppet.',
    reason_email_invalid: 'Kontrollera adressen.',
    reason_unexpected: 'Försök igen.',
    reason_unexpected_title: 'Något gick fel',
  },
  en: {
    reason_amount_invalid: 'Check the amount.',
    reason_unexpected: 'Try again.',
    reason_unexpected_title: 'Something went wrong',
  },
}

describe('Reason codes page', () => {
  test('reads the field and alert codes', () => {
    expect(parseReasons(file)).toEqual([
      { code: 'email_invalid', kind: 'field', line: 3 },
      { code: 'amount_invalid', kind: 'field', line: 4 },
      { code: 'unexpected', kind: 'alert', line: 7 },
    ])
  })

  test('shows each code with its messages in every language', () => {
    const page = reasonsPage(parseReasons(file), messages)
    expect(page).toContain('2 field codes and 1 alert codes.')
    // In code order, with the table's pipes and tags escaped.
    expect(page).toMatch(
      /\| `amount_invalid` \| Tarkista summa \\\| ja &lt;yritä>\. \| Kontrollera beloppet\. \| Check the amount\. \|\n\| `email_invalid` \|/,
    )
    expect(page).toContain(
      '| `unexpected` | **Jokin meni vikaan**<br>Yritä uudelleen. |',
    )
  })

  test('marks a missing message', () => {
    const page = reasonsPage(parseReasons(file), messages)
    expect(page).toContain(
      '| `email_invalid` | Tarkista osoite. | Kontrollera adressen. | *missing* |',
    )
  })
})
