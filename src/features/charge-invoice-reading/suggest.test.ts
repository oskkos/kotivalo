import { describe, expect, test } from 'vitest'
import { suggestChanges } from './suggest'
import {
  flat,
  invoice,
  invoicePeriod,
  line,
  period,
  tenancyOf,
} from './test-data'

const unreviewed = { reviewed: false }

const water = (amount: number, from = '2026-01-01') => ({
  id: 'vesi',
  kind: 'water' as const,
  basis: 'per_occupant' as const,
  description: null,
  periods: [period(amount, from)],
})

describe('What a charge invoice suggests', () => {
  test("A new year's charges", () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod(
          [
            line('maintenance', 'Hoitovastike', 22800),
            line('financing', 'Pääomavastike 1', 9310),
            line('water', 'Vesimaksu', 4800, { unitPrice: 2400, quantity: 2 }),
            line('telecom', 'Tietoliikenne', 700),
          ],
          { total: 37610 },
        ),
      ]),
      flat({
        maintenance: [period(21400, '2026-01-01')],
        financing: [
          {
            id: 'putki',
            name: 'Putkiremontti',
            periods: [period(8600, '2025-03-01')],
          },
        ],
        usage: [water(2200)],
        tenancies: [tenancyOf(2)],
      }),
      unreviewed,
    )

    expect(suggestion.changes).toMatchObject([
      {
        type: 'amount',
        target: { type: 'maintenance' },
        from: '2026-07-01',
        amount: 22800,
        previous: 21400,
        correction: false,
      },
      {
        type: 'amount',
        target: { type: 'financing', id: 'putki' },
        from: '2026-07-01',
        amount: 9310,
        previous: 8600,
      },
      {
        type: 'amount',
        target: { type: 'usage', id: 'vesi' },
        from: '2026-07-01',
        amount: 2400,
        previous: 2200,
      },
      {
        type: 'new_usage',
        kind: 'other',
        basis: 'fixed',
        description: 'Tietoliikenne',
        from: '2026-07-01',
        amount: 700,
      },
    ])
    expect(suggestion.blocking).toEqual([])
    expect(suggestion.mentions).toEqual([])
  })

  test('The same amounts suggest nothing', () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod(
          [
            line('maintenance', 'Hoitovastike', 22800),
            line('financing', 'Pääomavastike 1', 9310),
          ],
          { total: 32110 },
        ),
      ]),
      flat({
        maintenance: [period(22800, '2026-01-01')],
        financing: [
          {
            id: 'putki',
            name: 'Putkiremontti',
            periods: [period(9310, '2025-03-01')],
          },
        ],
      }),
      unreviewed,
    )

    expect(suggestion.changes).toEqual([])
    expect(suggestion.blocking).toEqual([])
    expect(suggestion.mentions).toEqual([])
  })

  test('An amount set from the same month is corrected', () => {
    const suggestion = suggestChanges(
      invoice([invoicePeriod([line('maintenance', 'Hoitovastike', 22800)])]),
      flat({
        maintenance: [
          period(21400, '2026-01-01', '2026-06-30'),
          period(22600, '2026-07-01'),
        ],
      }),
      unreviewed,
    )

    expect(suggestion.changes).toMatchObject([
      {
        type: 'amount',
        target: { type: 'maintenance' },
        from: '2026-07-01',
        amount: 22800,
        previous: 22600,
        correction: true,
      },
    ])
  })

  test('An older invoice suggests nothing', () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod([line('maintenance', 'Hoitovastike', 21000)], {
          start: '2026-01-01',
          end: '2026-06-30',
        }),
      ]),
      flat({
        maintenance: [
          period(21400, '2025-01-01', '2026-06-30'),
          period(22800, '2026-07-01'),
        ],
      }),
      unreviewed,
    )

    expect(suggestion.changes).toEqual([])
    expect(suggestion.mentions).toEqual([
      {
        type: 'older_than_charges',
        period: 0,
        target: { type: 'maintenance' },
      },
    ])
  })

  describe('an older invoice makes no new charge beside one that starts later', () => {
    const firstHalf = { start: '2026-01-01', end: '2026-06-30' }
    const fixed = (
      id: string,
      kind: 'parking' | 'other',
      description: string | null,
    ) => ({
      id,
      kind,
      basis: 'fixed' as const,
      description,
      periods: [period(700, '2026-07-01')],
    })

    test('for water, a financing charge and another usage charge', () => {
      const suggestion = suggestChanges(
        invoice([
          invoicePeriod(
            [
              line('water', 'Vesimaksu', 4400, {
                unitPrice: 2200,
                quantity: 2,
              }),
              line('financing', 'Pääomavastike 1', 8600),
              line('telecom', 'Tietoliikenne', 650),
            ],
            firstHalf,
          ),
        ]),
        flat({
          financing: [
            {
              id: 'putki',
              name: 'Putkiremontti',
              periods: [period(9310, '2026-07-01')],
            },
          ],
          usage: [
            water(2400, '2026-07-01'),
            fixed('netti', 'other', 'Laajakaista'),
          ],
          tenancies: [tenancyOf(2)],
        }),
        unreviewed,
      )

      expect(suggestion.changes).toEqual([])
      expect(suggestion.blocking).toEqual([])
      expect(suggestion.mentions).toEqual([
        {
          type: 'older_than_charges',
          period: 0,
          target: { type: 'usage', id: 'vesi' },
        },
        {
          type: 'older_than_charges',
          period: 0,
          target: { type: 'financing', id: 'putki' },
        },
        {
          type: 'older_than_charges',
          period: 0,
          target: { type: 'usage', id: 'netti' },
        },
      ])
    })

    test('and several such charges need a choice', () => {
      const financing = (id: string, name: string) => ({
        id,
        name,
        periods: [period(9310, '2026-07-01')],
      })
      const suggestion = suggestChanges(
        invoice([
          invoicePeriod(
            [
              line('financing', 'Pääomavastike 1', 8600),
              line('parking', 'Autopaikka', 650),
              line('other', 'Tietoliikenne', 650),
            ],
            firstHalf,
          ),
        ]),
        flat({
          financing: [
            financing('putki', 'Putkiremontti'),
            financing('hissi', 'Hissi'),
          ],
          usage: [
            fixed('p1', 'parking', null),
            fixed('p2', 'parking', null),
            fixed('o1', 'other', 'Laajakaista'),
            fixed('o2', 'other', 'Pesutupa'),
          ],
        }),
        unreviewed,
      )

      expect(suggestion.changes).toEqual([])
      expect(suggestion.blocking.map((p) => p.type)).toEqual([
        'needs_choice',
        'needs_choice',
        'needs_choice',
      ])
    })
  })

  test('An invoice from before the ownership starts at the ownership', () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod([line('maintenance', 'Hoitovastike', 21000)], {
          start: '2026-01-01',
          end: '2026-06-30',
        }),
      ]),
      flat({ ownedFrom: '2026-03-15' }),
      unreviewed,
    )

    expect(suggestion.changes).toMatchObject([
      {
        type: 'amount',
        target: { type: 'maintenance' },
        from: '2026-03-01',
        amount: 21000,
        previous: null,
      },
    ])
  })

  test('A period that ends before the ownership suggests nothing', () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod([line('maintenance', 'Hoitovastike', 21000)], {
          start: '2026-01-01',
          end: '2026-02-28',
        }),
      ]),
      flat({ ownedFrom: '2026-03-15' }),
      unreviewed,
    )

    expect(suggestion.changes).toEqual([])
    expect(suggestion.mentions).toEqual([
      { type: 'before_ownership', period: 0 },
    ])
  })

  test('An extra maintenance charge is a one-off month', () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod(
          [
            line('maintenance', 'Hoitovastike', 22800),
            line('extra_maintenance', 'Ylimääräinen hoitovastike', 22800),
          ],
          { start: '2026-01-01', end: '2026-01-31', total: 45600 },
        ),
      ]),
      flat({ maintenance: [period(22800, '2026-01-01')] }),
      unreviewed,
    )

    expect(suggestion.changes).toMatchObject([
      { type: 'one_off', month: '2026-01-01', amount: 45600, previous: null },
    ])
    expect(suggestion.changes).toHaveLength(1)
  })

  test('a stored one-off month of another amount is replaced, of the same amount left', () => {
    const lines = [
      line('maintenance', 'Hoitovastike', 22800),
      line('extra_maintenance', 'Ylimääräinen hoitovastike', 22800),
    ]
    const reading = invoice([
      invoicePeriod(lines, { start: '2026-01-01', end: '2026-01-31' }),
    ])
    const exception = (amount: number) => ({
      id: 'e',
      month: '2026-01',
      amount,
      note: null,
    })
    const base = { maintenance: [period(22800, '2026-01-01')] }

    expect(
      suggestChanges(
        reading,
        flat({ ...base, maintenanceExceptions: [exception(30000)] }),
        unreviewed,
      ).changes,
    ).toMatchObject([{ type: 'one_off', amount: 45600, previous: 30000 }])
    expect(
      suggestChanges(
        reading,
        flat({ ...base, maintenanceExceptions: [exception(45600)] }),
        unreviewed,
      ).changes,
    ).toEqual([])
  })

  test('an extra maintenance charge in a longer period is left to the user', () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod([
          line('maintenance', 'Hoitovastike', 22800),
          line('extra_maintenance', 'Ylimääräinen hoitovastike', 2000),
        ]),
      ]),
      flat({ maintenance: [period(22800, '2026-01-01')] }),
      unreviewed,
    )

    expect(suggestion.changes).toEqual([])
    expect(suggestion.mentions).toEqual([
      { type: 'extra_maintenance_left', period: 0, line: 1 },
    ])
  })

  test('an extra maintenance charge without a recorded maintenance line is left to the user', () => {
    const january = { start: '2026-01-01', end: '2026-01-31' }
    const extra = line('extra_maintenance', 'Ylimääräinen hoitovastike', 22800)
    const suggest = (lines: Parameters<typeof invoicePeriod>[0]) =>
      suggestChanges(
        invoice([invoicePeriod(lines, january)]),
        flat({ maintenance: [period(22800, '2025-01-01')] }),
        unreviewed,
      )

    const alone = suggest([extra])
    expect(alone.changes).toEqual([])
    expect(alone.mentions).toContainEqual({
      type: 'extra_maintenance_alone',
      period: 0,
      line: 0,
    })

    const leftOut = suggest([
      line('maintenance', 'Hoitovastike', 22800, { target: 'skip' }),
      extra,
    ])
    expect(leftOut.changes).toEqual([])
    expect(leftOut.mentions).toContainEqual({
      type: 'extra_maintenance_alone',
      period: 0,
      line: 1,
    })
  })

  test("an extra maintenance charge before the maintenance charge's first period is left to the user", () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod(
          [
            line('maintenance', 'Hoitovastike', 20000),
            line('extra_maintenance', 'Ylimääräinen hoitovastike', 20000),
          ],
          { start: '2025-04-01', end: '2025-04-30' },
        ),
      ]),
      flat({ maintenance: [period(22800, '2026-01-01')] }),
      unreviewed,
    )

    expect(suggestion.changes).toEqual([])
    expect(suggestion.mentions).toEqual([
      {
        type: 'older_than_charges',
        period: 0,
        target: { type: 'maintenance' },
      },
      { type: 'extra_maintenance_alone', period: 0, line: 1 },
    ])
  })

  test('Two periods on one invoice', () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod(
          [
            line('maintenance', 'Hoitovastike', 2880),
            line('project', 'Hankeosuusmaksu', 20000),
          ],
          { start: '2026-06-01', end: '2026-06-30' },
        ),
        invoicePeriod([line('maintenance', 'Hoitovastike', 20160)], {
          start: '2026-07-01',
          end: '2027-06-30',
        }),
      ]),
      flat({ maintenance: [period(2880, '2026-01-01')] }),
      unreviewed,
    )

    expect(suggestion.changes).toMatchObject([
      {
        type: 'amount',
        target: { type: 'maintenance' },
        from: '2026-07-01',
        amount: 20160,
        previous: 2880,
      },
    ])
    expect(suggestion.mentions).toEqual([
      { type: 'project_fee', period: 0, line: 1 },
    ])
  })

  test('periods are compared in order, each against the earlier ones changes', () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod([line('maintenance', 'Hoitovastike', 23000)], {
          start: '2026-06-01',
          end: '2026-06-30',
        }),
        invoicePeriod([line('maintenance', 'Hoitovastike', 23000)], {
          start: '2026-07-01',
          end: '2027-06-30',
        }),
      ]),
      flat({ maintenance: [period(22000, '2026-01-01')] }),
      unreviewed,
    )

    // July's amount is what June's change left: nothing more to change.
    expect(suggestion.changes).toMatchObject([
      { from: '2026-06-01', amount: 23000, previous: 22000 },
    ])
    expect(suggestion.changes).toHaveLength(1)
  })

  test('A charge missing from the invoice is only mentioned', () => {
    const suggestion = suggestChanges(
      invoice([invoicePeriod([line('maintenance', 'Hoitovastike', 22800)])]),
      flat({
        maintenance: [period(22800, '2026-01-01')],
        usage: [
          {
            id: 'paikka',
            kind: 'parking',
            basis: 'fixed',
            description: null,
            periods: [period(1500, '2025-03-01')],
          },
        ],
      }),
      unreviewed,
    )

    expect(suggestion.changes).toEqual([])
    expect(suggestion.mentions).toEqual([
      {
        type: 'missing_from_invoice',
        period: 0,
        target: { type: 'usage', id: 'paikka' },
      },
    ])
  })

  test('A different number of occupants is only mentioned', () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod([
          line('water', 'Vesimaksu', 7200, { unitPrice: 2400, quantity: 3 }),
        ]),
      ]),
      flat({ usage: [water(2400)], tenancies: [tenancyOf(2)] }),
      unreviewed,
    )

    expect(suggestion.changes).toEqual([])
    expect(suggestion.mentions).toEqual([
      {
        type: 'occupants_differ',
        period: 0,
        line: 0,
        target: { type: 'usage', id: 'vesi' },
        invoice: 3,
        tenancy: 2,
      },
    ])
  })

  test("Lines that don't add up stop the one-step accept", () => {
    const reading = invoice([
      invoicePeriod(
        [
          line('maintenance', 'Hoitovastike', 22800),
          line('financing', 'Pääomavastike', 9310),
          line('water', 'Vesimaksu', 4800),
        ],
        { total: 37610 },
      ),
    ])
    const stored = flat({ maintenance: [period(22800, '2026-01-01')] })

    expect(suggestChanges(reading, stored, unreviewed).blocking).toContainEqual(
      { type: 'total_differs', period: 0, total: 37610, sum: 36910 },
    )
    const reviewed = suggestChanges(reading, stored, { reviewed: true })
    expect(reviewed.blocking).toEqual([])
    expect(reviewed.warnings).toContainEqual({
      type: 'total_differs',
      period: 0,
      total: 37610,
      sum: 36910,
    })
  })

  test("Another flat's invoice stops the one-step accept", () => {
    const reading = invoice(
      [invoicePeriod([line('maintenance', 'Hoitovastike', 22800)])],
      { unit: 'B 12' },
    )

    expect(suggestChanges(reading, flat(), unreviewed).blocking).toContainEqual(
      { type: 'unit_differs', unit: 'B 12' },
    )
    expect(
      suggestChanges(reading, flat(), { reviewed: true }).warnings,
    ).toContainEqual({ type: 'unit_differs', unit: 'B 12' })
  })

  test("another housing company's invoice stops it, whatever its legal form", () => {
    const periods = [invoicePeriod([line('maintenance', 'Hoitovastike', 1)])]

    expect(
      suggestChanges(
        invoice(periods, { company: 'Asunto Oy Koivupolku 7' }),
        flat(),
        unreviewed,
      ).blocking,
    ).toEqual([])
    expect(
      suggestChanges(
        invoice(periods, { company: 'As Oy Kuusikuja 3' }),
        flat(),
        unreviewed,
      ).blocking,
    ).toContainEqual({ type: 'company_differs', company: 'As Oy Kuusikuja 3' })
  })

  test('a missing unit or company stops nothing', () => {
    const suggestion = suggestChanges(
      invoice([invoicePeriod([line('maintenance', 'Hoitovastike', 1)])], {
        unit: null,
        company: null,
      }),
      flat(),
      unreviewed,
    )

    expect(suggestion.blocking).toEqual([])
  })

  test('A missing start stops the one-step accept', () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod([line('maintenance', 'Hoitovastike', 22800)], {
          start: null,
        }),
      ]),
      flat(),
      { reviewed: true },
    )

    expect(suggestion.changes).toEqual([])
    expect(suggestion.blocking).toEqual([{ type: 'start_missing', period: 0 }])
  })

  test('a line that needs a choice stops the one-step accept', () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod([
          line('financing', 'Pääomavastike 4', 4500),
          line('financing', 'Pääomavastike 5', 2600),
        ]),
      ]),
      flat({
        financing: [
          { id: 'a', name: 'Julkisivu', periods: [period(4200, '2025-03-01')] },
          { id: 'b', name: 'Hissi', periods: [period(2400, '2025-03-01')] },
        ],
      }),
      unreviewed,
    )

    expect(suggestion.blocking.map((p) => p.type)).toEqual([
      'needs_choice',
      'needs_choice',
    ])
    expect(suggestion.changes).toEqual([])
  })

  describe('two lines of a period set to the same charge both need a choice', () => {
    const suggest = (
      lines: Parameters<typeof invoicePeriod>[0],
      more: Parameters<typeof flat>[0] = {},
    ) =>
      suggestChanges(
        invoice([invoicePeriod(lines)]),
        flat({
          financing: [
            {
              id: 'putki',
              name: 'Putkiremontti',
              periods: [period(8600, '2025-03-01')],
            },
          ],
          ...more,
        }),
        unreviewed,
      )
    const bothBlocked = [
      { type: 'needs_choice', line: 0 },
      { type: 'needs_choice', line: 1 },
    ]

    test('when the user chose it for both', () => {
      const suggestion = suggest([
        line('financing', 'Lyhennys', 7000, { target: 'putki' }),
        line('financing', 'Korko', 2000, { target: 'putki' }),
      ])

      expect(suggestion.changes).toEqual([])
      expect(suggestion.blocking).toMatchObject(bothBlocked)
    })

    test('when one is chosen and the other matched by its name', () => {
      const suggestion = suggest([
        line('financing', 'Korko', 2000, { target: 'putki' }),
        line('financing', 'Putkiremontti', 7000),
      ])

      expect(suggestion.changes).toEqual([])
      expect(suggestion.blocking).toMatchObject(bothBlocked)
    })

    test('until the other line is left out', () => {
      const suggestion = suggest([
        line('financing', 'Lyhennys', 7000, { target: 'putki' }),
        line('financing', 'Korko', 2000, { target: 'skip' }),
      ])

      expect(suggestion.blocking).toEqual([])
      expect(suggestion.changes).toMatchObject([
        { target: { id: 'putki' }, amount: 7000 },
      ])
    })

    test('for the maintenance charge', () => {
      const suggestion = suggest(
        [
          line('maintenance', 'Hoitovastike', 22800),
          line('maintenance', 'Hoitovastike, tontti', 3000),
        ],
        { financing: [], maintenance: [period(21400, '2026-01-01')] },
      )

      expect(suggestion.changes).toEqual([])
      expect(suggestion.blocking).toMatchObject(bothBlocked)
    })

    test('for one of the charges whose sum another line is', () => {
      const parking = (id: string, amount: number) => ({
        id,
        kind: 'parking' as const,
        basis: 'fixed' as const,
        description: null,
        periods: [period(amount, '2025-03-01')],
      })
      const suggestion = suggest(
        [
          line('parking', 'Autopaikat', 4000),
          line('parking', 'Autopaikka', 1700, { target: 'a' }),
        ],
        { usage: [parking('a', 1500), parking('b', 2500)] },
      )

      expect(suggestion.changes).toEqual([])
      expect(suggestion.blocking).toMatchObject(bothBlocked)
    })
  })

  describe('a line set to a new charge follows the rules of adding one by hand', () => {
    const putki = {
      id: 'putki',
      name: 'Putkiremontti',
      periods: [period(8600, '2025-03-01')],
    }
    const autumn = { start: '2026-07-01', end: '2026-12-31' }
    const spring = { start: '2027-01-01', end: '2027-06-30' }

    test('a financing charge with a taken name needs a choice', () => {
      const suggestion = suggestChanges(
        invoice([
          invoicePeriod([
            line('financing', 'putkiremontti', 9310, { target: 'new' }),
          ]),
        ]),
        flat({ financing: [putki] }),
        unreviewed,
      )

      expect(suggestion.changes).toEqual([])
      expect(suggestion.blocking).toMatchObject([
        { type: 'needs_choice', options: [{ type: 'financing', id: 'putki' }] },
      ])
    })

    test('two new financing charges with one name need a choice', () => {
      for (const target of [undefined, 'new']) {
        const suggestion = suggestChanges(
          invoice([
            invoicePeriod([
              line('financing', 'Rahoitusvastike', 7000, { target }),
              line('financing', 'Rahoitusvastike', 2000, { target }),
            ]),
          ]),
          flat(),
          unreviewed,
        )

        expect(suggestion.changes).toEqual([])
        expect(suggestion.blocking.map((p) => p.type)).toEqual([
          'needs_choice',
          'needs_choice',
        ])
      }
    })

    test('a charge without a name needs a choice', () => {
      const suggestion = suggestChanges(
        invoice([
          invoicePeriod([
            line('financing', '', 7000, { target: 'new' }),
            line('other', '', 500, { target: 'new' }),
          ]),
        ]),
        flat(),
        unreviewed,
      )

      expect(suggestion.changes).toEqual([])
      expect(suggestion.blocking.map((p) => p.type)).toEqual([
        'needs_choice',
        'needs_choice',
      ])
    })

    test('a later period continues the charge an earlier one created', () => {
      const lines = (financing: number, space: number) => [
        line('financing', 'Pääomavastike 2', financing, { target: 'new' }),
        line('parking', 'Autopaikka', 1500, { target: 'new' }),
        line('parking', 'Autopaikka', space, { target: 'new' }),
      ]
      const suggestion = suggestChanges(
        invoice([
          invoicePeriod(lines(4000, 2500), autumn),
          invoicePeriod(lines(4200, 2600), spring),
        ]),
        flat({ financing: [putki] }),
        unreviewed,
      )

      expect(suggestion.blocking).toEqual([])
      expect(suggestion.changes).toMatchObject([
        { type: 'new_financing', id: 'new:0', name: 'Pääomavastike 2' },
        { type: 'new_usage', id: 'new:1', amount: 1500 },
        { type: 'new_usage', id: 'new:2', amount: 2500 },
        {
          type: 'amount',
          target: { type: 'financing', id: 'new:0' },
          from: '2027-01-01',
          amount: 4200,
          previous: 4000,
        },
        {
          type: 'amount',
          target: { type: 'usage', id: 'new:2' },
          from: '2027-01-01',
          amount: 2600,
          previous: 2500,
        },
      ])
      expect(suggestion.changes).toHaveLength(5)
    })
  })

  test('a notice or another document suggests nothing', () => {
    for (const kind of ['charge_notice', 'charge_proposal', 'other'] as const) {
      const suggestion = suggestChanges(
        invoice([invoicePeriod([line('maintenance', 'Hoitovastike', 1)])], {
          kind,
        }),
        flat(),
        unreviewed,
      )

      expect(suggestion).toMatchObject({
        kind,
        changes: [],
        mentions: [],
        blocking: [],
      })
    }
  })

  test("a per-occupant water line whose amount isn't whole cents per occupant is only mentioned", () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod([line('water', 'Vesimaksu', 5001, { quantity: 2 })]),
      ]),
      flat({ usage: [water(2400)], tenancies: [tenancyOf(2)] }),
      unreviewed,
    )

    expect(suggestion.changes).toEqual([])
    expect(suggestion.mentions).toEqual([
      { type: 'amount_unknown', period: 0, line: 0 },
    ])
  })

  test('Water billed by the cubic metre is a fixed charge', () => {
    for (const basis of ['cubic_metre', null] as const) {
      const suggestion = suggestChanges(
        invoice([
          invoicePeriod([
            line('water', 'Vesimaksu', 4400, {
              unitPrice: 550,
              quantity: 8,
              basis,
            }),
          ]),
        ]),
        flat({ tenancies: [tenancyOf(2)] }),
        unreviewed,
      )

      expect(suggestion.changes).toMatchObject([
        {
          type: 'new_usage',
          kind: 'water',
          basis: 'fixed',
          from: '2026-07-01',
          amount: 4400,
        },
      ])
    }
  })

  test('a new water charge is per occupant when the price is per person and times the quantity is the amount', () => {
    const perOccupant = suggestChanges(
      invoice([
        invoicePeriod([
          line('water', 'Vesimaksu', 4800, {
            unitPrice: 2400,
            quantity: 2,
            basis: 'person',
          }),
        ]),
      ]),
      flat(),
      unreviewed,
    )
    const fixed = suggestChanges(
      invoice([invoicePeriod([line('water', 'Vesimaksu', 4000)])]),
      flat(),
      unreviewed,
    )

    expect(perOccupant.changes).toMatchObject([
      { type: 'new_usage', kind: 'water', basis: 'per_occupant', amount: 2400 },
    ])
    expect(fixed.changes).toMatchObject([
      { type: 'new_usage', kind: 'water', basis: 'fixed', amount: 4000 },
    ])
  })

  test('a new financing charge is named as printed and a later period changes it', () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod([line('financing', '2150 Pääomavastike 1 A 4', 9310)], {
          start: '2026-07-01',
          end: '2026-12-31',
        }),
        invoicePeriod([line('financing', '2150 Pääomavastike 1 A 4', 9500)], {
          start: '2027-01-01',
          end: '2027-06-30',
        }),
      ]),
      flat(),
      unreviewed,
    )

    expect(suggestion.changes).toMatchObject([
      {
        type: 'new_financing',
        id: 'new:0',
        name: 'Pääomavastike 1',
        from: '2026-07-01',
        amount: 9310,
      },
      {
        type: 'amount',
        target: { type: 'financing', id: 'new:0' },
        from: '2027-01-01',
        amount: 9500,
        previous: 9310,
      },
    ])
  })

  test('an ended financing charge with the printed name is matched and started again', () => {
    const suggestion = suggestChanges(
      invoice([invoicePeriod([line('financing', 'Putkiremontti', 9310)])]),
      flat({
        financing: [
          {
            id: 'putki',
            name: 'Putkiremontti',
            periods: [
              period(8600, '2025-03-01', '2025-12-31'),
              period(0, '2026-01-01'),
            ],
          },
        ],
      }),
      unreviewed,
    )

    expect(suggestion.changes).toMatchObject([
      {
        type: 'amount',
        target: { type: 'financing', id: 'putki' },
        amount: 9310,
        previous: 0,
      },
    ])
  })

  test('the names of chosen and created charges are remembered', () => {
    const suggestion = suggestChanges(
      invoice([
        invoicePeriod([
          line('financing', 'Pääomavastike 4', 4700, { target: 'julkisivu' }),
          line('telecom', 'Tietoliikenne', 700),
        ]),
      ]),
      flat({
        financing: [
          {
            id: 'julkisivu',
            name: 'Julkisivu',
            periods: [period(4200, '2025-03-01')],
          },
        ],
      }),
      unreviewed,
    )

    expect(suggestion.remembered).toEqual([
      { name: '4', target: { type: 'financing', id: 'julkisivu' } },
      { name: 'tietoliikenne', target: { type: 'usage', id: 'new:0' } },
    ])
  })

  test('the key tells the changes apart', () => {
    const at = (amount: number) =>
      suggestChanges(
        invoice([invoicePeriod([line('maintenance', 'Hoitovastike', amount)])]),
        flat({ maintenance: [period(21400, '2026-01-01')] }),
        unreviewed,
      ).key

    expect(at(22800)).toBe(at(22800))
    expect(at(22800)).not.toBe(at(22900))
  })
})
