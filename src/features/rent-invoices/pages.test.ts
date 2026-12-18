import { describe, expect, test } from 'vitest'
import type { InvoiceMonth, InvoicePart } from './invoice-data'
import { invoicePages } from './pages'

const rent = (changes: Partial<Extract<InvoicePart, { type: 'rent' }>> = {}) =>
  ({
    type: 'rent',
    perMonth: 89000,
    oneOff: false,
    days: null,
    amount: 89000,
    ...changes,
  }) satisfies InvoicePart

const water = (changes: Partial<Extract<InvoicePart, { type: 'fee' }>> = {}) =>
  ({
    type: 'fee',
    kind: 'water',
    description: null,
    persons: 2,
    perUnit: 2200,
    days: null,
    amount: 4400,
    ...changes,
  }) satisfies InvoicePart

const month = (key: string, parts: InvoicePart[]): InvoiceMonth => ({
  month: key,
  dueDate: `${key}-05`,
  total: parts.reduce((sum, part) => sum + part.amount, 0),
  parts,
})

const keys = (pages: InvoiceMonth[][]) =>
  pages.map((page) => page.map((m) => m.month))

describe('invoicePages', () => {
  test('Months with the same parts share a page', () => {
    const pages = invoicePages(
      ['2027-02', '2027-03', '2027-04'].map((key) =>
        month(key, [rent(), water()]),
      ),
    )
    expect(keys(pages)).toEqual([['2027-02', '2027-03', '2027-04']])
  })

  test('A rent change starts a new page', () => {
    const pages = invoicePages([
      month('2027-05', [rent()]),
      month('2027-06', [rent({ perMonth: 92000, amount: 92000 })]),
      month('2027-07', [rent({ perMonth: 92000, amount: 92000 })]),
    ])
    expect(keys(pages)).toEqual([['2027-05'], ['2027-06', '2027-07']])
  })

  test('A one-off rent equal to the rent still starts a page', () => {
    const pages = invoicePages([
      month('2027-02', [rent()]),
      month('2027-03', [rent({ oneOff: true })]),
      month('2027-04', [rent()]),
    ])
    expect(keys(pages)).toEqual([['2027-02'], ['2027-03'], ['2027-04']])
  })

  test('A prorated month is alone', () => {
    const prorated = rent({ days: { runs: 16, of: 31 }, amount: 46000 })
    const pages = invoicePages([
      month('2027-03', [prorated]),
      month('2027-04', [rent()]),
      month('2027-05', [rent()]),
    ])
    expect(keys(pages)).toEqual([['2027-03'], ['2027-04', '2027-05']])
  })

  test('A gap splits', () => {
    const pages = invoicePages([
      month('2027-02', [rent()]),
      month('2027-04', [rent()]),
    ])
    expect(keys(pages)).toEqual([['2027-02'], ['2027-04']])
  })

  test('A gap across the new year does not split', () => {
    const pages = invoicePages([
      month('2027-12', [rent()]),
      month('2028-01', [rent()]),
    ])
    expect(keys(pages)).toEqual([['2027-12', '2028-01']])
  })

  test.each([
    ['the fee description', water({ description: 'Sauna' })],
    ['the fee kind', water({ kind: 'parking' })],
    ['the fee price', water({ perUnit: 2300 })],
    ['the occupants', water({ persons: 3 })],
    ['the fee amount', water({ amount: 4500 })],
    ['the fee days', water({ days: { runs: 10, of: 31 } })],
    ['a missing fee', null],
  ])('Changing %s splits', (_name, changed) => {
    const pages = invoicePages([
      month('2027-02', [rent(), water()]),
      month('2027-03', changed ? [rent(), changed] : [rent()]),
    ])
    expect(pages).toHaveLength(2)
  })

  test('Changing the rent price, its days or its amount splits', () => {
    for (const changed of [
      rent({ perMonth: 90000 }),
      rent({ amount: 88000 }),
      rent({ days: { runs: 28, of: 28 } }),
    ]) {
      expect(
        invoicePages([month('2027-02', [rent()]), month('2027-03', [changed])]),
      ).toHaveLength(2)
    }
  })

  test('No months have no pages', () => {
    expect(invoicePages([])).toEqual([])
  })
})
