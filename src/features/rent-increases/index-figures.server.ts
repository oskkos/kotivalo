// The cost-of-living index's figures for the forms (openspec: rent-increases,
// "Cost-of-living index figures"; design.md decision 5): the figures kept in
// D1, read from the source again only when a new month should be out, at
// most once an hour. A failure to read keeps what is kept, and a failure to
// save still gives what was read. The dependencies are
// passed in so Workers tests can drive it.
import { isoDateInFinland } from '#/lib/dates'
import {
  COST_OF_LIVING_SERIES,
  IndexError,
  type IndexSource,
} from '#/server/index-figures/index-figures'
import type { Logger } from '#/server/log/log'
import type { LimitResult, LimitRule } from '#/server/platform/limits.server'
import type {
  IndexFigureRepository,
  KeptIndexFigure,
} from './index-figure.repository.server'
import { latestPublishedMonth } from './publication'

/** Months read when some are kept: a recent month may be revised. */
export const REREAD_MONTHS = 24

/** One call an hour to Statistics Finland, whoever asks. */
export const INDEX_READ_LIMIT: LimitRule = { windowSeconds: 3600, max: 1 }

export interface FiguresDeps {
  source: IndexSource
  figures: Pick<IndexFigureRepository, 'all' | 'upsert'>
  consumeLimit: (key: string, rule: LimitRule) => Promise<LimitResult>
  log: Logger
  now: () => Date
}

/**
 * The figures of the cost-of-living index, oldest month first: empty when
 * none are kept and none could be read.
 */
export async function figuresFor(
  deps: FiguresDeps,
): Promise<KeptIndexFigure[]> {
  const { source, figures } = deps
  const series = COST_OF_LIVING_SERIES
  if (!source.cached) {
    // Nothing is kept: the committed table is as cheap to read as D1.
    return await read(deps, undefined, [])
  }
  const kept = await figures.all(series)
  const latestKept = kept.at(-1)?.month
  const due = latestPublishedMonth(isoDateInFinland(deps.now()))
  if (latestKept !== undefined && latestKept >= due) {
    return kept
  }
  const limit = await deps.consumeLimit(`index:${series}`, INDEX_READ_LIMIT)
  if (!limit.allowed) {
    return kept
  }
  return await read(
    deps,
    latestKept === undefined ? undefined : REREAD_MONTHS,
    kept,
  )
}

/**
 * Reads the source and keeps what it gave. A failure to read is logged and
 * leaves `kept` as it is; a failure to save is logged on its own, and what
 * was read is used all the same.
 */
async function read(
  deps: FiguresDeps,
  months: number | undefined,
  kept: KeptIndexFigure[],
): Promise<KeptIndexFigure[]> {
  const { source, figures, log } = deps
  let got: KeptIndexFigure[]
  try {
    got = await source.read(COST_OF_LIVING_SERIES, months)
  } catch (error) {
    if (error instanceof IndexError && error.failure === 'invalid') {
      log.error('rent_increase.index_response_invalid', {}, error)
    } else {
      log.warn('rent_increase.index_fetch_failed', {
        failure: error instanceof IndexError ? error.failure : 'unavailable',
      })
    }
    return kept
  }
  if (source.cached) {
    try {
      await figures.upsert(COST_OF_LIVING_SERIES, got)
      log.info('rent_increase.index_fetched', {
        latestMonth: got.at(-1)?.month,
      })
    } catch (error) {
      log.error('rent_increase.index_save_failed', {}, error)
    }
  }
  // What was read replaces the same months of what was kept.
  const byMonth = new Map(kept.map((f) => [f.month, f]))
  for (const figure of got) {
    byMonth.set(figure.month, figure)
  }
  return [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month))
}
