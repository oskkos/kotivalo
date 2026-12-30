// Input for a tenancy's rent increase terms, shared by the form and the
// server functions (openspec: rent-increases, "A tenancy's rent increase
// terms"). Errors are reason codes (src/lib/reasons.ts), never text. The
// values of the methods that are not chosen are dropped, whatever was typed.
import { z } from 'zod'
import { typedAmount } from '#/features/recurring-amounts/schemas'
import type { IsoDate } from '#/lib/dates'
import { parseDecimal } from '#/lib/decimal'
import type { FieldReason } from '#/lib/reasons'
import { INCREASE_METHODS } from '#/server/db/schema'
import type { TermsWrite } from './terms'

const id = z.string().min(1).max(64)

/** The first month of the cost-of-living index (1951:10 = 100). */
export const FIRST_INDEX_MONTH = '1951-10'

export const FIRST_YEAR_RANGE = { min: 2000, max: 2100 } as const
export const MAX_POINT_FIGURE = 99_999
/** Basis points: 0,01 % to 20 %. */
export const PERCENTAGE_RANGE = { min: 1, max: 2000 } as const

const methods = z.enum(INCREASE_METHODS)

/** The terms as typed. Everything is text, as a form holds it. */
const typedTerms = z.object({
  /** `1`–`12`, from a list of month names. */
  reviewMonth: z.string(),
  firstYear: z.string(),
  method: methods,
  /** The percentage a year, `3` or `3,5`. */
  percentage: z.string(),
  /** `YYYY-MM`. */
  referenceMonth: z.string(),
  referenceFigure: z.string(),
  /** The reference rent in euros. */
  referenceRent: z.string(),
})

export type TypedTerms = z.infer<typeof typedTerms>

/** The terms' fields with their empty values, for a form's defaults. */
export const emptyTypedTerms: TypedTerms = {
  reviewMonth: '1',
  firstYear: '',
  method: 'index',
  percentage: '',
  referenceMonth: '',
  referenceFigure: '',
  referenceRent: '',
}

/** What a form sends for a tenancy's terms. */
export interface TermsInput {
  propertyId: string
  tenancyId: string
  terms: TypedTerms
}

/**
 * The terms input of a tenancy of a flat, checked against `today` (a date in
 * Finland): the reference month may not be after the current month. The
 * result is what the repository stores.
 */
export function rentIncreaseTermsInput(today: IsoDate) {
  const thisMonth = today.slice(0, 7)
  return z
    .object({ propertyId: id, tenancyId: id, terms: typedTerms })
    .transform((input, context) => {
      const { terms } = input
      const issue = (path: keyof TypedTerms, message: FieldReason) => {
        context.addIssue({ code: 'custom', message, path: ['terms', path] })
      }
      const reviewMonth = /^\d{1,2}$/.test(terms.reviewMonth.trim())
        ? Number(terms.reviewMonth)
        : Number.NaN
      if (!(reviewMonth >= 1 && reviewMonth <= 12)) {
        issue('reviewMonth', 'date_invalid')
      }
      const year = /^\d{4}$/.test(terms.firstYear.trim())
        ? Number(terms.firstYear)
        : Number.NaN
      if (!(year >= FIRST_YEAR_RANGE.min && year <= FIRST_YEAR_RANGE.max)) {
        issue('firstYear', 'increase_first_year_invalid')
      }
      const write: TermsWrite = {
        reviewMonth,
        firstYear: year,
        method: terms.method,
        percentage: null,
        referenceMonth: null,
        referenceFigure: null,
        referenceRent: null,
      }
      if (terms.method === 'percentage') {
        const basisPoints = parseDecimal(terms.percentage, 2)
        if (
          basisPoints === undefined ||
          basisPoints < PERCENTAGE_RANGE.min ||
          basisPoints > PERCENTAGE_RANGE.max
        ) {
          issue('percentage', 'increase_percentage_invalid')
        } else {
          write.percentage = basisPoints
        }
      }
      if (terms.method === 'index') {
        const month = terms.referenceMonth.trim()
        if (
          !/^\d{4}-(0[1-9]|1[0-2])$/.test(month) ||
          month < FIRST_INDEX_MONTH ||
          month > thisMonth
        ) {
          issue('referenceMonth', 'increase_reference_month_invalid')
        } else {
          write.referenceMonth = `${month}-01`
        }
        const figure = parseDecimal(terms.referenceFigure, 0)
        if (figure === undefined || figure < 1 || figure > MAX_POINT_FIGURE) {
          issue('referenceFigure', 'increase_figure_invalid')
        } else {
          write.referenceFigure = figure
        }
        const rent = typedAmount.safeParse(terms.referenceRent)
        if (rent.success) {
          write.referenceRent = rent.data
        } else {
          issue('referenceRent', 'amount_invalid')
        }
      }
      return { propertyId: input.propertyId, tenancyId: input.tenancyId, write }
    })
}

/** How many index figures a form asks for with the terms. */
export const getRentIncreaseInput = z.object({
  propertyId: id,
  tenancyId: id,
  figures: z.enum(['none', 'recent', 'all']),
})

export const removeRentIncreaseTermsInput = z.object({
  propertyId: id,
  tenancyId: id,
})
