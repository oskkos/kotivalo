import { describe, expect, test } from 'vitest'
import type { Ledger, LedgerMonth, LedgerRow } from './ledger'
import { monthTable } from './month-table'
import { tenantNamed } from '#/test/tenants'

let sequence = 0
const row = (over: Partial<LedgerRow>): LedgerRow => ({
  key: `row-${String(++sequence)}`,
  date: '2025-03-01',
  kind: 'cost',
  part: 'insurance',
  cents: 100,
  counted: true,
  computed: false,
  mark: null,
  source: { kind: 'entry', id: 'e', category: 'insurance', note: null },
  link: { kind: 'entry', id: 'e' },
  ...over,
})
const payment = (cents: number) =>
  row({
    kind: 'income',
    part: 'rent_payments',
    cents,
    source: {
      kind: 'payment',
      tenancyId: 't',
      month: '2025-03',
      tenants: [tenantNamed('Aino Koski')],
      fromDeposit: false,
    },
  })
const charge = (
  id: string,
  part: LedgerRow['part'],
  cents: number,
  over: Partial<LedgerRow> = {},
) =>
  row({
    part,
    cents,
    computed: true,
    source: { kind: 'month', month: '2025-03', id, name: 'Putkiremontti' },
    ...over,
  })

/** A month whose sums are those of its counted rows, as the ledger makes it. */
const month = (key: string, rows: LedgerRow[]): LedgerMonth => {
  const sum = (kind: LedgerRow['kind']) =>
    rows
      .filter((r) => r.counted && r.kind === kind)
      .reduce((total, r) => total + r.cents, 0)
  const income = sum('income')
  const costs = sum('cost')
  return {
    month: key,
    vacant: false,
    rows,
    income,
    costs,
    net: income - costs,
  }
}
const ledger = (months: LedgerMonth[]): Ledger => ({
  months,
  tenths: [],
  remainders: [],
})
const keys = (l: Ledger) => monthTable(l).columns.map((c) => c.key)

describe('The income and costs page as a table on wide screens', () => {
  test('each month has its amounts under the columns, newest first', () => {
    const table = monthTable(
      ledger([
        month('2025-05', [
          row({ cents: 24000 }),
          charge('m', 'maintenance_charge', 21400),
        ]),
        month('2025-03', [
          payment(89000),
          charge('m', 'maintenance_charge', 21400),
          charge('w', 'water', 2200),
        ]),
      ]),
    )
    expect(table.columns.map((c) => c.key)).toEqual([
      'rent',
      'charge:maintenance_charge:m',
      'charge:water:w',
      'recorded',
      'costs',
      'net',
    ])
    expect(table.rows.map((r) => [r.month.month, r.cells])).toEqual([
      ['2025-05', [null, 21400, null, 24000, 45400, -45400]],
      ['2025-03', [89000, 21400, 2200, null, 23600, 65400]],
    ])
    expect(table.totals).toEqual([89000, 42800, 2200, 24000, 69000, 20000])
  })

  test('two charges of the same name have a column each', () => {
    expect(
      keys(
        ledger([
          month('2025-03', [
            charge('w', 'water', 2200),
            charge('a', 'financing_charge', 8600),
            charge('b', 'financing_charge', 1200),
          ]),
        ]),
      ),
    ).toEqual([
      'rent',
      'charge:financing_charge:a',
      'charge:financing_charge:b',
      'charge:water:w',
      'recorded',
      'costs',
      'net',
    ])
  })

  test('a one-off month is in the column of its charge', () => {
    const table = monthTable(
      ledger([
        month('2025-04', [charge('w', 'water', 2200)]),
        month('2025-03', [
          charge('w', 'water', 1000, {
            source: {
              kind: 'month',
              month: '2025-03',
              id: 'w',
              name: null,
              oneOff: { note: 'Hyvitys' },
            },
          }),
        ]),
      ]),
    )
    expect(table.columns.map((c) => c.key)).toEqual([
      'rent',
      'charge:water:w',
      'recorded',
      'costs',
      'net',
    ])
    expect(table.rows.map((r) => r.cells)).toEqual([
      [null, 2200, null, 2200, -2200],
      [null, 1000, null, 1000, -1000],
    ])
  })

  test('damage kept from a deposit lowers the recorded costs', () => {
    const table = monthTable(
      ledger([
        month('2025-03', [
          row({ cents: 14500 }),
          row({
            cents: -5000,
            part: 'deposit_damage',
            source: {
              kind: 'deposit_damage',
              tenancyId: 't',
              tenants: null,
            },
          }),
        ]),
      ]),
    )
    expect(table.rows[0].cells).toEqual([null, 9500, 9500, -9500])
  })

  test('what is not counted and other income have columns only when there is some', () => {
    const table = monthTable(
      ledger([
        month('2025-03', [
          payment(89000),
          row({ kind: 'income', part: 'other_income', cents: 4000 }),
          charge('f', 'financing_charge', 8600, {
            counted: false,
            mark: 'capitalised',
          }),
        ]),
      ]),
    )
    expect(table.columns.map((c) => c.key)).toEqual([
      'rent',
      'other_income',
      'recorded',
      'costs',
      'net',
      'not_counted',
    ])
    expect(table.rows[0].cells).toEqual([89000, 4000, null, 0, 93000, 8600])
  })
})
