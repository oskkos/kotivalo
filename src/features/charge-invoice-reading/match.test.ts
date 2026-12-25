import { describe, expect, test } from 'vitest'
import { cleanName, matchLines, normaliseName, type ChargeSet } from './match'
import { invoicePeriod, line, period } from './test-data'

const context = {
  apartmentNumber: 'A 4',
  unit: 'A 4',
  names: [] as {
    name: string
    financingChargeId: string | null
    usageChargeId: string | null
  }[],
  created: [],
  occupants: () => 2,
}

const financing = (id: string, name: string | null, amount: number) => ({
  id,
  name,
  periods: [period(amount, '2025-03-01')],
})

const set = (more: Partial<ChargeSet> = {}): ChargeSet => ({
  maintenance: [],
  financing: [],
  usage: [],
  ...more,
})

describe("Matching an invoice's lines to the flat's charges", () => {
  test('The only financing charge matches the only financing line', () => {
    const matches = matchLines(
      invoicePeriod([line('financing', 'Pääomavastike 1', 9310)]),
      '2026-07',
      set({ financing: [financing('putki', 'Putkiremontti', 8600)] }),
      context,
    )

    expect(matches[0].resolution).toEqual({ type: 'financing', id: 'putki' })
  })

  test('A financing charge matches by its name', () => {
    const matches = matchLines(
      invoicePeriod([
        line('financing', 'Rahoitusvastike Julkisivu 1100', 4500),
        line('financing', 'Rahoitusvastike Hissi', 2400),
      ]),
      '2026-07',
      set({
        financing: [
          financing('julkisivu', 'Julkisivu', 4200),
          financing('hissi', 'Hissi', 2400),
        ],
      }),
      context,
    )

    expect(matches.map((m) => m.resolution)).toEqual([
      { type: 'financing', id: 'julkisivu' },
      { type: 'financing', id: 'hissi' },
    ])
  })

  test("Two financing lines that don't match need a choice", () => {
    const matches = matchLines(
      invoicePeriod([
        line('financing', 'Pääomavastike 4', 4500),
        line('financing', 'Pääomavastike 5', 2600),
      ]),
      '2026-07',
      set({
        financing: [
          financing('julkisivu', 'Julkisivu', 4200),
          financing('hissi', 'Hissi', 2400),
        ],
      }),
      context,
    )

    expect(matches.map((m) => m.resolution.type)).toEqual(['choice', 'choice'])
  })

  test('A remembered name matches the next invoice', () => {
    const matches = matchLines(
      invoicePeriod([
        line('financing', 'Pääomavastike 4', 4700),
        line('financing', 'Pääomavastike 5', 2600),
      ]),
      '2026-07',
      set({
        financing: [
          financing('julkisivu', 'Julkisivu', 4200),
          financing('hissi', 'Hissi', 2400),
        ],
      }),
      {
        ...context,
        names: [
          { name: '4', financingChargeId: 'julkisivu', usageChargeId: null },
        ],
      },
    )

    expect(matches[0].resolution).toEqual({
      type: 'financing',
      id: 'julkisivu',
    })
    expect(matches[1].resolution.type).toBe('choice')
  })

  test('The water charge is compared by its unit price', () => {
    const matches = matchLines(
      invoicePeriod([
        line('water', 'Vesimaksu', 4800, { unitPrice: 2400, quantity: 2 }),
      ]),
      '2026-07',
      set({
        usage: [
          {
            id: 'vesi',
            kind: 'water',
            basis: 'per_occupant',
            description: null,
            periods: [period(2200, '2025-03-01')],
          },
        ],
      }),
      context,
    )

    expect(matches[0].resolution).toEqual({ type: 'usage', ids: ['vesi'] })
  })

  test('Two parking spaces are compared as their sum', () => {
    const parking = (id: string, amount: number) => ({
      id,
      kind: 'parking' as const,
      basis: 'fixed' as const,
      description: null,
      periods: [period(amount, '2025-03-01')],
    })
    const matches = matchLines(
      invoicePeriod([line('parking', 'Autohallipaikka', 4000)]),
      '2026-07',
      set({ usage: [parking('a', 1500), parking('b', 2500)] }),
      context,
    )

    expect(matches[0].resolution).toEqual({ type: 'usage', ids: ['a', 'b'] })
  })

  test('Two parking spaces that differ from the sum need a choice', () => {
    const parking = (id: string, amount: number) => ({
      id,
      kind: 'parking' as const,
      basis: 'fixed' as const,
      description: null,
      periods: [period(amount, '2025-03-01')],
    })
    const matches = matchLines(
      invoicePeriod([line('parking', 'Autohallipaikka', 4500)]),
      '2026-07',
      set({ usage: [parking('a', 1500), parking('b', 2500)] }),
      context,
    )

    expect(matches[0].resolution.type).toBe('choice')
  })

  test('The unit and the accounting code are left out of a name', () => {
    const printed = '2150 Tietoliikennemaksu A 4'

    expect(
      normaliseName(printed, { apartmentNumber: 'A 4', unit: 'A 4' }),
    ).toBe('tietoliikennemaksu')
    const matches = matchLines(
      invoicePeriod([line('telecom', printed, 700)]),
      '2026-07',
      set({
        usage: [
          {
            id: 'tele',
            kind: 'other',
            basis: 'fixed',
            description: 'Tietoliikenne',
            periods: [period(650, '2025-03-01')],
          },
        ],
      }),
      context,
    )
    // Not the same name, not the same amount: the line needs a choice.
    expect(matches[0].resolution.type).toBe('choice')
  })

  test('a corrected target comes before everything else', () => {
    const matches = matchLines(
      invoicePeriod([
        line('financing', 'Pääomavastike 1', 9310, { target: 'hissi' }),
      ]),
      '2026-07',
      set({
        financing: [
          financing('putki', 'Putkiremontti', 8600),
          financing('hissi', 'Hissi', 2400),
        ],
      }),
      context,
    )

    expect(matches[0]).toMatchObject({
      resolution: { type: 'financing', id: 'hissi' },
      remember: true,
    })
  })

  test('a line left out, an extra maintenance charge and a project fee have no charge', () => {
    const matches = matchLines(
      invoicePeriod([
        line('maintenance', 'Hoitovastike', 22800, { target: 'skip' }),
        line('extra_maintenance', 'Ylimääräinen hoitovastike', 22800),
        line('project', 'Hankeosuusmaksu', 20000),
      ]),
      '2026-07',
      set(),
      context,
    )

    expect(matches.map((m) => m.resolution.type)).toEqual([
      'none',
      'none',
      'none',
    ])
  })

  test('a line with no counterpart is a new charge, remembered', () => {
    const matches = matchLines(
      invoicePeriod([line('telecom', 'Tietoliikenne', 700)]),
      '2026-07',
      set(),
      context,
    )

    expect(matches[0]).toMatchObject({
      resolution: { type: 'new' },
      remember: true,
    })
  })

  test('two lines matched to one charge both need a choice', () => {
    const matches = matchLines(
      invoicePeriod([
        line('financing', 'Putkiremontti', 8800),
        line('financing', 'Pääomavastike 2', 8600),
      ]),
      '2026-07',
      set({
        financing: [
          financing('putki', 'Putkiremontti', 8600),
          financing('hissi', 'Hissi', 2400),
        ],
      }),
      context,
    )

    // The first matches by its name and the second by the amount: both are
    // the same charge.
    expect(matches.map((m) => m.resolution.type)).toEqual(['choice', 'choice'])
  })
})

describe('names', () => {
  test('one- and two-digit numbers count, longer ones are codes', () => {
    const none = { apartmentNumber: null, unit: null }

    expect(normaliseName('Pääomavastike 4', none)).toBe('4')
    expect(normaliseName('Pääomavastike 5', none)).toBe('5')
    expect(normaliseName('Rahoitusvastike Julkisivu 1100', none)).toBe(
      'julkisivu',
    )
    expect(normaliseName('Finansieringsvederlag, Hiss', none)).toBe('hiss')
  })

  test('a unit inside another word is kept', () => {
    expect(
      normaliseName('Kaapeli a 40', { apartmentNumber: 'A 4', unit: null }),
    ).toBe('kaapeli a 40')
  })

  test('a new charge is named as printed without the unit and the code', () => {
    const leaveOut = { apartmentNumber: 'A 4', unit: 'A 4' }

    expect(cleanName('2150 Tietoliikennemaksu A 4', leaveOut)).toBe(
      'Tietoliikennemaksu',
    )
    expect(cleanName('x'.repeat(80), leaveOut)).toHaveLength(60)
  })
})
