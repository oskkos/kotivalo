import { describe, expect, test } from 'vitest'
import { reminderEmail } from './digest'
import type { Reminder } from './due'
import { tenantNamed } from '#/test/tenants'

const appUrl = 'https://kotivalo.example'

const rentLate: Reminder = {
  kind: 'rent_late',
  subject: 't1:2027-01',
  propertyId: 'koivupolku',
  address: 'Koivupolku 7 A 4',
  arose: '2027-01-06',
  repeat: false,
  details: {
    kind: 'rent_late',
    tenancyId: 't1',
    tenants: [tenantNamed('Mikko Lehtinen')],
    month: '2027-01',
    missing: 39000,
    dueDate: '2027-01-05',
  },
}

const ending: Reminder = {
  kind: 'tenancy_ending',
  subject: 't2:2027-03-31',
  propertyId: 'kuusikuja',
  address: 'Kuusikuja 3 B 12',
  arose: '2027-03-17',
  repeat: false,
  details: {
    kind: 'tenancy_ending',
    tenancyId: 't2',
    tenants: [tenantNamed('Aino Koski')],
    lastRentDay: '2027-03-31',
  },
}

const deposit: Reminder = {
  kind: 'deposit_return',
  subject: 't1',
  propertyId: 'koivupolku',
  address: 'Koivupolku 7 A 4',
  arose: '2027-04-01',
  repeat: false,
  details: {
    kind: 'deposit_return',
    tenancyId: 't1',
    tenants: [tenantNamed('Mikko Lehtinen')],
    deposit: 178000,
    deadline: '2027-04-14',
  },
}

const tax: Reminder = {
  kind: 'tax_season',
  subject: 'koivupolku:2026',
  propertyId: 'koivupolku',
  address: 'Koivupolku 7 A 4',
  arose: '2027-04-01',
  repeat: false,
  details: { kind: 'tax_season', year: 2026 },
}

/** Amounts are written with non-breaking spaces. */
const plain = (text: string) => text.replace(/\u00a0/g, ' ')

const annika = { email: 'annika@example.com', locale: 'fi' as const }

describe('The daily reminder email', () => {
  test('Two flats in one email', () => {
    const email = reminderEmail(annika, [rentLate, ending], appUrl)

    expect(email.to).toBe('annika@example.com')
    expect(email.subject).toBe('Kotivalo: 2 muistutusta')
    expect(plain(email.text)).toContain(
      'Koivupolku 7 A 4\n- Mikko: vuokraa puuttuu 390,00 € (tammikuu 2027). Eräpäivä oli 5.1.2027.\n  Avaa kuukauden vuokra: https://kotivalo.example/properties/koivupolku/rent/t1/2027-01',
    )
    expect(plain(email.text)).toContain(
      'Kuusikuja 3 B 12\n- Aino: vuokrasuhteen viimeinen vuokrapäivä on 31.3.2027.\n  Avaa vuokrasuhde: https://kotivalo.example/properties/kuusikuja/tenancy',
    )
  })

  test("The email follows the user's language", () => {
    const email = reminderEmail(
      { email: 'annika@example.com', locale: 'sv' },
      [rentLate],
      appUrl,
    )

    expect(email.subject).toBe('Kotivalo: 1 påminnelse')
    expect(plain(email.text)).toContain('390,00 €')
    expect(plain(email.text)).toContain('5.1.2027')
    expect(plain(email.text)).toContain('januari 2027')
    expect(email.html).toContain('<html lang="sv">')
  })

  test('The email links to turning reminders off', () => {
    const email = reminderEmail(annika, [rentLate], appUrl)

    expect(plain(email.text)).toContain(
      'Avaa tilisivu: https://kotivalo.example/account',
    )
    expect(plain(email.text)).toContain('sammuttaa ne tilisivulta')
  })

  test('a flat’s reminders are one section, in the order given', () => {
    const email = reminderEmail(annika, [rentLate, ending, deposit], appUrl)

    expect(plain(email.text).match(/Koivupolku 7 A 4\n/g)).toHaveLength(1)
    expect(plain(email.text).indexOf('vuokraa puuttuu')).toBeLessThan(
      plain(email.text).indexOf('on palauttamatta'),
    )
  })

  test('links each kind to the page where it is handled', () => {
    const email = reminderEmail(annika, [deposit, tax], appUrl)

    expect(plain(email.text)).toContain(
      'https://kotivalo.example/properties/koivupolku/tenancy/t1/deposit',
    )
    expect(plain(email.text)).toContain(
      'https://kotivalo.example/year-summary/koivupolku?year=2026',
    )
    expect(plain(email.text)).toContain('1 780,00 €')
    expect(plain(email.text)).toContain('14.4.2027')
  })

  test('marks a repeat', () => {
    const email = reminderEmail(annika, [{ ...rentLate, repeat: true }], appUrl)

    expect(plain(email.text)).toContain('Toinen muistutus: Mikko')
  })

  test('has no other user’s data and no email address in the text', () => {
    const email = reminderEmail(annika, [rentLate], appUrl)

    expect(plain(email.text)).not.toContain('annika@example.com')
    expect(plain(email.text)).not.toContain('jussi')
  })
})

describe("How a tenancy's tenants are named", () => {
  test("A reminder names the tenants in the recipient's language", () => {
    const couple: Reminder = {
      ...rentLate,
      details: {
        ...(rentLate.details as Extract<
          Reminder['details'],
          { kind: 'rent_late' }
        >),
        tenants: [tenantNamed('Aino Koski'), tenantNamed('Mikko Lehtinen')],
      },
    }
    const email = reminderEmail(
      { email: 'annika@example.com', locale: 'sv' },
      [couple],
      appUrl,
    )
    expect(email.text).toContain('Aino och Mikko')
    expect(email.text).not.toContain('Koski')
    expect(email.text).not.toContain('Lehtinen')
  })
})
