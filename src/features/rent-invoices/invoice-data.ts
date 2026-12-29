// What the rent invoice is drawn from (openspec:
// rent-invoices): the answer of the server and the types of its parts. Types
// only, so the pure document model can use it.
import type { IsoDate } from '#/lib/dates'
import type { ProratedDays } from '#/features/rent-payments/status'
import type { ChargeKind } from '#/server/db/schema'
import type { TenantName } from '#/lib/tenant-names'

/** A part of a month's rent, without a one-off rent's note (it isn't printed). */
export type InvoicePart =
  | {
      type: 'rent'
      /** Cents: the rent before proration, or the one-off amount. */
      perMonth: number
      /** A one-off rent: its own page, even when it equals the rent. */
      oneOff: boolean
      days: ProratedDays | null
      amount: number
    }
  | {
      type: 'fee'
      kind: ChargeKind
      description: string | null
      /** The month's occupants for a per-occupant fee, else null. */
      persons: number | null
      /** Cents per month or per occupant per month. */
      perUnit: number
      days: ProratedDays | null
      amount: number
    }

export interface InvoiceMonth {
  /** `YYYY-MM`. */
  month: string
  dueDate: IsoDate
  /** Cents. */
  total: number
  parts: InvoicePart[]
}

/** What the invoice and the schedule are drawn from. */
export interface RentInvoiceData {
  ok: true
  /** Today in Finland. */
  today: IsoDate
  /** The tenants' names, in order; no contact details are drawn. */
  tenants: TenantName[]
  address: { streetAddress: string; postcode: string; city: string }
  payee: { iban: string; holder: string }
  /** The creditor reference, digits. */
  reference: string
  /** The months with an expected rent: from the tenancy's start to twelve months after this one, cut at its end. */
  months: InvoiceMonth[]
}
