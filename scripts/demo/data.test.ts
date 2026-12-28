import { describe, expect, test } from 'vitest'
import {
  demoDataProblems,
  demoQueries,
  monthBefore,
  type DemoRows,
} from './data.ts'

const emails = { annika: 'annika@example.com', oskari: 'oskari@example.com' }

function filled(): DemoRows {
  const share = (street: string, user_id: string, share = 10000) => ({
    street,
    user_id,
    share,
  })
  return {
    users: [
      { id: 'a', email: emails.annika },
      { id: 'o', email: emails.oskari },
    ],
    plus: [{ user_id: 'a' }],
    shares: [
      share('Koivukatu 8 A 14', 'a', 5000),
      share('Koivukatu 8 A 14', 'o', 5000),
      share('Satamakatu 2 C 5', 'a'),
      share('Esimerkkikatu 5 A 6', 'a'),
      share('Kuusikuja 3 B 12', 'o'),
    ],
    tenancies: [
      {
        id: 'k',
        street: 'Koivukatu 8 A 14',
        valid_from: '2026-04-01',
        valid_to: null,
      },
      {
        id: 's',
        street: 'Satamakatu 2 C 5',
        valid_from: '2026-02-01',
        valid_to: '2026-11-30',
      },
      {
        id: 'e',
        street: 'Esimerkkikatu 5 A 6',
        valid_from: '2026-01-01',
        valid_to: null,
      },
      {
        id: 'u',
        street: 'Kuusikuja 3 B 12',
        valid_from: '2026-03-01',
        valid_to: null,
      },
    ],
    payments: [
      { tenancy_id: 'k', month: '2026-11' },
      { tenancy_id: 'k', month: '2026-12' },
      { tenancy_id: 's', month: '2026-11' },
      { tenancy_id: 'e', month: '2027-01' },
      { tenancy_id: 'u', month: '2027-01' },
    ],
    entryYears: ['a', 'o'].flatMap((user_id) =>
      ['2026', '2027'].map((year) => ({ user_id, year })),
    ),
    readings: [{ street: 'Esimerkkikatu 5 A 6' }],
  }
}

const problems = (change: Partial<DemoRows> = {}) =>
  demoDataProblems({ ...filled(), ...change }, emails, '2027-01')

describe("The demo's flats show what Plus adds", () => {
  test("Annika's Plus covers the shared flat for Oskari", () => {
    expect(problems()).toEqual([])
    expect(problems({ plus: [] })).toContain('Annika has no Plus')
    expect(problems({ plus: [{ user_id: 'o' }] })).toContain('Oskari has Plus')
    expect(
      problems({
        shares: filled().shares.filter(
          (row) => !(row.user_id === 'a' && row.share === 5000),
        ),
      }),
    ).toContain("Oskari's limit counts Koivukatu 8 A 14, Kuusikuja 3 B 12")
  })

  test('The data reaches the month before', () => {
    expect(monthBefore('2027-01')).toBe('2026-12')
    expect(monthBefore('2026-10')).toBe('2026-09')
    expect(
      problems({ payments: [{ tenancy_id: 'k', month: '2026-11' }] }),
    ).toContain('Koivukatu 8 A 14: rent is paid to 2026-11, not 2026-12')
    expect(
      problems({
        entryYears: filled().entryYears.filter((row) => row.year === '2026'),
      }),
    ).toContain('annika has no entry in 2027')
  })

  test("Only the shared flat's rent is unpaid", () => {
    const { payments } = filled()
    expect(
      problems({
        payments: [...payments, { tenancy_id: 'k', month: '2027-01' }],
      }),
    ).toEqual(['Koivukatu 8 A 14: rent is paid to 2027-01, not 2026-12'])
    expect(
      problems({
        payments: payments.map((payment) =>
          payment.tenancy_id === 'u'
            ? { ...payment, month: '2026-12' }
            : payment,
        ),
      }),
    ).toEqual(['Kuusikuja 3 B 12: rent is paid to 2026-12, not 2027-01'])
    // Without its tenancy a flat has no rent to be paid or late.
    expect(problems({ tenancies: [] })).toEqual([
      'Koivukatu 8 A 14 has no tenancy in force',
      'Esimerkkikatu 5 A 6 has no tenancy in force',
      'Kuusikuja 3 B 12 has no tenancy in force',
    ])
    expect(
      problems({
        tenancies: filled().tenancies.map((tenancy) =>
          tenancy.id === 'e' ? { ...tenancy, valid_to: '2026-12-31' } : tenancy,
        ),
      }),
    ).toContain('Esimerkkikatu 5 A 6 has no tenancy in force')
  })

  test('a paper has a stored reading', () => {
    expect(problems({ readings: [] })).toEqual([
      'No paper has a stored reading',
    ])
  })

  test("the queries are limited to the two people's accounts", () => {
    for (const query of Object.values(demoQueries(emails))) {
      expect(query).toContain("'annika@example.com', 'oskari@example.com'")
    }
  })
})
