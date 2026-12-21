// Server functions for the year summary page and a flat's form 7H page. The
// logic is in year-summary.server.ts; these validate the input, check the
// session and wire in the request context.
import { createServerFn } from '@tanstack/react-start'
import { yearSummaryDeps } from './deps.server'
import { flatYearInput, yearSummaryInput } from './schemas'
import {
  loadFlatYear,
  loadYearSummary,
  loadYearSummaryPdf,
} from './year-summary.server'

export const getYearSummary = createServerFn({ method: 'GET' })
  .validator(yearSummaryInput)
  .handler(async ({ data }) =>
    loadYearSummary(await yearSummaryDeps(), data.year, data.person),
  )

export const getFlatYear = createServerFn({ method: 'GET' })
  .validator(flatYearInput)
  .handler(async ({ data }) =>
    loadFlatYear(
      await yearSummaryDeps(),
      data.propertyId,
      data.year,
      data.person,
    ),
  )

export const getYearSummaryPdf = createServerFn({ method: 'GET' })
  .validator(yearSummaryInput)
  .handler(async ({ data }) =>
    loadYearSummaryPdf(await yearSummaryDeps(), data.year, data.person),
  )
