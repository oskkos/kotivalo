// A tenancy's rent increase terms as the domain holds them (openspec:
// rent-increases, "A tenancy's rent increase terms"). Pure types: the schema,
// the calculations and the repository share them.
import type { IsoDate } from '#/lib/dates'
import type { IncreaseMethod } from '#/server/db/schema'

/** What a tenancy's lease says about rent increases. */
export interface RentIncreaseTerms {
  tenancyId: string
  /** 1–12. */
  reviewMonth: number
  firstYear: number
  method: IncreaseMethod
  /** Basis points a year; only for `percentage`. */
  percentage: number | null
  /** The month's first day; only for `index`. */
  referenceMonth: IsoDate | null
  /** The point figure of the reference month; only for `index`. */
  referenceFigure: number | null
  /** Cents; only for `index`. */
  referenceRent: number | null
}

export type TermsWrite = Omit<RentIncreaseTerms, 'tenancyId'>
