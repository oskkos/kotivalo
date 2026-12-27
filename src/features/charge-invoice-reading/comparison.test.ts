import { describe, expect, test } from 'vitest'
import { compareWithFlat } from './comparison'
import { suggestChanges, type FlatForSuggestion } from './suggest'
import {
  flat,
  invoice,
  invoicePeriod,
  line,
  period,
  tenancyOf,
} from './test-data'
import type { StoredReading } from './stored-reading'

const compare = (reading: StoredReading, of: FlatForSuggestion) =>
  compareWithFlat(reading, of, suggestChanges(reading, of, { reviewed: false }))

const water = {
  id: 'vesi',
  kind: 'water' as const,
  basis: 'per_occupant' as const,
  description: null,
  periods: [period(2200, '2026-01-01')],
}
const charged = flat({
  maintenance: [period(21400, '2026-01-01')],
  financing: [
    {
      id: 'putki',
      name: 'Putkiremontti',
      periods: [period(8600, '2025-03-01')],
    },
  ],
  usage: [water],
  tenancies: [tenancyOf(2)],
})
const lines = [
  line('maintenance', 'Hoitovastike', 22800),
  line('financing', 'Pääomavastike 1', 8600),
  line('water', 'Vesimaksu', 4800, { unitPrice: 2400, quantity: 2 }),
]

describe("The invoice's charges compared on wide screens", () => {
  test('The changes of a charge invoice in a table', () => {
    expect(compare(invoice([invoicePeriod(lines)]), charged)).toEqual([
      {
        period: 0,
        month: '2026-07-01',
        lines: [
          {
            line: 0,
            charge: { type: 'maintenance' },
            now: 21400,
            invoice: 22800,
          },
          {
            line: 1,
            charge: { type: 'financing', id: 'putki' },
            now: 8600,
            invoice: 8600,
          },
          {
            line: 2,
            charge: { type: 'usage', id: 'vesi' },
            now: 4400,
            invoice: 4800,
          },
        ],
        total: { now: 34400, invoice: 36200 },
      },
    ])
  })

  test('A line without a charge in Kotivalo', () => {
    const [table] = compare(
      invoice([
        invoicePeriod([...lines, line('telecom', 'Tietoliikenne', 700)]),
      ]),
      charged,
    )
    expect(table.lines[3]).toEqual({
      line: 3,
      charge: null,
      now: null,
      invoice: 700,
    })
    expect(table.total).toEqual({ now: 34400, invoice: 36900 })
  })

  test('A line that needs a choice leaves the sums out', () => {
    const two = flat({
      financing: [
        { id: 'a', name: 'Katto', periods: [period(5000, '2025-03-01')] },
        { id: 'b', name: 'Hissi', periods: [period(6000, '2025-03-01')] },
      ],
    })
    const [table] = compare(
      invoice([invoicePeriod([line('financing', 'Pääomavastike', 7000)])]),
      two,
    )
    expect(table.lines).toEqual([
      { line: 0, charge: null, now: null, invoice: 7000 },
    ])
    expect(table.total).toBeNull()
  })

  test('A line that is not a monthly charge leaves the sums out', () => {
    const [table] = compare(
      invoice([
        invoicePeriod([
          ...lines,
          line('extra_maintenance', 'Ylimääräinen hoitovastike', 22800),
        ]),
      ]),
      charged,
    )
    expect(table.lines[3]).toEqual({
      line: 3,
      charge: null,
      now: null,
      invoice: 22800,
    })
    expect(table.total).toBeNull()
  })

  test('an amount that was not read leaves the sums out', () => {
    const [table] = compare(
      invoice([invoicePeriod([line('maintenance', 'Hoitovastike', null)])]),
      charged,
    )
    expect(table.lines[0]).toMatchObject({ now: 21400, invoice: null })
    expect(table.total).toBeNull()
  })

  test('a period without a start, and a paper that is not an invoice, have no table', () => {
    expect(
      compare(invoice([invoicePeriod(lines, { start: null })]), charged),
    ).toEqual([])
    expect(
      compare(
        invoice([invoicePeriod(lines)], { kind: 'charge_notice' }),
        charged,
      ),
    ).toEqual([])
  })
})
