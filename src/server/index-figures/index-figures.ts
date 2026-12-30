// The cost-of-living index's monthly point figures, independent of where they
// come from (CLAUDE.md, "Cloudflare stays inside src/server/platform/"): the
// same shape as `server/ai/` and `server/push/`. Features call the request
// context's `indexSource`; Statistics Finland's adapter and the fixed table
// are in src/server/platform/ (openspec: rent-increases, design.md decision 4).
import type { IsoDate } from '#/lib/dates'
import type { IndexSeries } from '#/server/db/schema'

export type { IndexSeries }

/** The series' name for the code that stores it: 1951:10 = 100. */
export const COST_OF_LIVING_SERIES =
  'cost_of_living_1951' as const satisfies IndexSeries

/** One month's point figure; `month` is the month's first day. */
export interface IndexFigure {
  month: IsoDate
  figure: number
}

/** Why a source could not give figures. */
export type IndexFailure = 'unavailable' | 'invalid'

/**
 * A failed read. `unavailable`: no answer (a connection, a timeout, a status
 * other than 200). `invalid`: an answer of an unexpected shape, which may
 * mean the service changed and someone should look.
 */
export class IndexError extends Error {
  readonly failure: IndexFailure

  constructor(failure: IndexFailure, message: string, options?: ErrorOptions) {
    super(message, options)
    this.name = 'IndexError'
    this.failure = failure
  }
}

/**
 * Reads a series' figures, oldest month first: the latest `months` months, or
 * every month when `months` is not given. Throws `IndexError`.
 */
export interface IndexSource {
  /**
   * The figures read are kept in the database and asked for again only when
   * a new month should be out. False for a source that is as cheap as the
   * database (the committed table): it is read every time, so no test
   * depends on what an earlier one kept.
   */
  readonly cached: boolean
  read(series: IndexSeries, months?: number): Promise<IndexFigure[]>
}
