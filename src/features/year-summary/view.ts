// What the year summary's server functions return to the pages (openspec:
// year-summary, design decision 5): computed views only, so other owners'
// ids, payment rows and tenancies outside the year never reach the browser.
import type { IsoDate } from '#/lib/dates'
import type { RowBreakdown } from './breakdown'
import type { Check, FlatYear, RowNumber } from './summary'

/** A flat's card on the year summary page. */
export interface FlatCard {
  propertyId: string
  streetAddress: string
  housingCompanyName: string | null
  businessId: string | null
  /** Basis points at the end of the holder's period in the year. */
  share: number
  /** Row 2.1, cents. */
  income: number
  /** Rows 2.2–2.5 summed, cents. */
  costs: number
  /** Rows 2.1–2.5, cents. */
  rows: Record<RowNumber, number>
  checks: Check[]
  /** The whole flats' owners with their shares; empty for one owner. */
  owners: CardOwner[]
}

/** An owner on a whole flat's card. */
export interface CardOwner {
  /** `null` for a deleted account. */
  name: string | null
  /** Basis points at the end of the year or of their period. */
  share: number
  isYou: boolean
}

/** Whose figures are shown. */
export type HolderView =
  | { kind: 'own' }
  | { kind: 'whole' }
  | { kind: 'person'; userId: string; name: string | null }

export interface YearSummaryView {
  /** Whose figures the cards are. */
  holder: HolderView
  /**
   * Another owner in the year, for the sheet, and the chosen person with 0
   * flats when they had no share in it; sorted by name.
   */
  people: { userId: string; name: string | null; flats: number }[]
  /** The flats in the own summary and in the whole flats. */
  counts: { own: number; whole: number }
  /** Today in Finland. */
  today: IsoDate
  year: number
  /** Oldest first; empty without a share in any flat. */
  years: number[]
  /** The flats in the summary, unsorted: sort by address for display. */
  flats: FlatCard[]
  /** Flats the user can see without a share in the year. */
  notIncluded: { propertyId: string; streetAddress: string }[]
}

/** The flat's address as form 7H's page shows it. */
export interface FlatAddress {
  id: string
  streetAddress: string
  postcode: string
  city: string
}

/** An owner of the whole flat, with their row 2.1. */
export interface FlatOwner extends CardOwner {
  userId: string
  /** Row 2.1 at their share, cents. */
  income: number
}

/** The flat's year on its form 7H page: the rows and what they are counted from. */
export interface FlatYearPage extends Omit<
  FlatYear,
  'propertyId' | 'included'
> {
  breakdown: Record<RowNumber, RowBreakdown>
}

export type FlatYearView =
  | {
      ok: true
      today: IsoDate
      year: number
      property: FlatAddress
      holder: HolderView
      /** The whole flat's owners, empty for one owner. */
      owners: FlatOwner[]
      /** The user no longer has access: the page is read-only, own share only. */
      former: boolean
      /** The flats of the holder's summary for the year, unsorted. */
      flats: { propertyId: string; streetAddress: string; share: number }[]
      /** Null when the holder had no share in the flat in the year. */
      flat: FlatYearPage | null
    }
  | { ok: false; reason: 'property_not_found' }

/** A flat's page in the PDF: the address and the flat's year as the form 7H page has it. */
export interface PdfFlat
  extends FlatAddressFields, Omit<FlatYear, 'propertyId' | 'included'> {
  propertyId: string
  /** The whole flat's owners, empty for one owner. */
  owners: FlatOwner[]
}

type FlatAddressFields = Pick<
  FlatAddress,
  'streetAddress' | 'postcode' | 'city'
>

/** What the year summary PDF shows, computed once for the holder and year. */
export interface YearSummaryPdfView {
  holder: HolderView
  /** The holder's name; empty for the whole flats. */
  holderName: string | null
  today: IsoDate
  year: number
  /** The flats in the summary, unsorted. */
  cards: FlatCard[]
  notIncluded: { propertyId: string; streetAddress: string }[]
  /** One per card, in the cards' order. */
  flats: PdfFlat[]
}
