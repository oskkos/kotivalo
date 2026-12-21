// The income and costs page's server function. The read is in
// ledger.server.ts; this validates the input and uses the year summary's
// dependencies, which check the session.
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { propertyRefInput } from '#/features/recurring-amounts/schemas'
import { yearSummaryDeps } from '#/features/year-summary/deps.server'
import { getLedgerView } from './ledger.server'

const ledgerInput = propertyRefInput.extend({
  year: z.number().int().min(2000).max(2100).optional(),
})

export const getLedger = createServerFn({ method: 'GET' })
  .validator(ledgerInput)
  .handler(async ({ data }) =>
    getLedgerView(await yearSummaryDeps(), data.propertyId, data.year),
  )
