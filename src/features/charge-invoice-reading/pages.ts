// How many pages of a housing company paper were read, and what the card says
// of it (openspec: charge-invoice-reading, "The charge invoice card" and
// "Reading a housing company paper again", design decisions 5 and 6). Pure.
import type { StoredReading } from './stored-reading'

/** A housing company paper is read from its first 12 pages at most. */
export const HOUSING_COMPANY_PAGES = 12

/**
 * How long a call to read a housing company paper may take: 12 pages took
 * over 20 s in the test of 2026-12-26, with today's prompt as well. Workers
 * counts CPU time, not the time spent waiting for the provider.
 */
export const PAPER_TIMEOUT_MS = 45_000

/** What a reading before the pages asked for were stored asked for. */
const EARLIER_PAGES = 4

/** What the card says of the pages read; none for a file that was shorter. */
export type PageNote =
  /** The first 12 pages were read; the later ones are checked by hand. */
  | { kind: 'limit'; pages: number }
  /** The allowance cut the pages asked for: the file may have more pages. */
  | { kind: 'cut'; pages: number }
  /** A reading stored before the pages asked for were: the first four. */
  | { kind: 'earlier'; pages: number }

/**
 * The note for a reading that counted `pages` after asking for `pagesAsked`
 * (null for one stored before). A file shorter than the pages asked for says
 * nothing: all of it was read.
 */
export function pageNote(
  pages: number,
  pagesAsked: number | null,
): PageNote | undefined {
  if (pagesAsked === null) {
    return pages === EARLIER_PAGES ? { kind: 'earlier', pages } : undefined
  }
  if (pages !== pagesAsked) {
    return undefined
  }
  return pagesAsked >= HOUSING_COMPANY_PAGES
    ? { kind: 'limit', pages }
    : { kind: 'cut', pages }
}

/** The reading the allowance cut short, so the file may have more pages. */
export function cutShort(reading: {
  pages: number
  pagesAsked: number | null
}): boolean {
  return pageNote(reading.pages, reading.pagesAsked)?.kind === 'cut'
}

/**
 * The reading is as it was read: no correction was saved (of the charges or
 * of the summary) and no charge was created from it (the accept points a line
 * at the charge it created).
 */
export function isAsRead(row: {
  reading: Pick<StoredReading, 'periods' | 'summaryCorrected'>
  reviewedAt: Date | null
}): boolean {
  return (
    row.reviewedAt === null &&
    row.reading.summaryCorrected !== true &&
    row.reading.periods.every((period) =>
      period.lines.every((line) => line.target === undefined),
    )
  )
}

/** Whether *Lue tekoälyllä uudelleen* is offered and accepted. */
export function canReadAgain(row: {
  reading: Pick<StoredReading, 'periods' | 'summaryCorrected'>
  reviewedAt: Date | null
  pages: number
  pagesAsked: number | null
}): boolean {
  return cutShort(row) && isAsRead(row)
}
