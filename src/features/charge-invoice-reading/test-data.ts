// Builders for the tests of the charge invoice reading's pure parts: a flat
// as Koivupolku 7 A 4 and readings of invoices with fictional amounts.
import type { Period } from '#/features/recurring-amounts/periods'
import type { FlatForSuggestion } from './suggest'
import type { StoredLine, StoredPeriod, StoredReading } from './stored-reading'

export const period = (
  value: number,
  validFrom: string,
  validTo: string | null = null,
): Period<number> => ({ validFrom, validTo, value })

export function line(
  type: StoredLine['type'],
  name: string,
  amount: number | null,
  more: Partial<StoredLine> = {},
): StoredLine {
  return {
    type,
    name,
    amount,
    unitPrice: null,
    quantity: null,
    basis: null,
    ...more,
  }
}

export function invoicePeriod(
  lines: StoredLine[],
  more: Partial<StoredPeriod> = {},
): StoredPeriod {
  return {
    start: '2026-07-01',
    end: '2027-06-30',
    total: null,
    lines,
    ...more,
  }
}

export function invoice(
  periods: StoredPeriod[],
  more: Partial<StoredReading> = {},
): StoredReading {
  return {
    version: 1,
    kind: 'charge_invoice',
    category: 'charges',
    company: 'As Oy Koivupolku 7',
    unit: 'A 4',
    periods,
    treatment: null,
    summary: null,
    dates: null,
    ...more,
  }
}

/** Koivupolku 7 A 4, owned since 2025, with no charges unless given. */
export function flat(more: Partial<FlatForSuggestion> = {}): FlatForSuggestion {
  return {
    apartmentNumber: 'A 4',
    housingCompany: 'As Oy Koivupolku 7',
    ownedFrom: '2025-01-01',
    maintenance: [],
    maintenanceExceptions: [],
    financing: [],
    usage: [],
    tenancies: [],
    names: [],
    ...more,
  }
}

/** A tenancy of `persons` occupants from 2025-03-01, still running. */
export const tenancyOf = (persons: number) => ({
  validFrom: '2025-03-01',
  validTo: null,
  occupants: [period(persons, '2025-03-01')],
})
