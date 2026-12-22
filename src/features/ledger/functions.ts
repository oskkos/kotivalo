// The income and costs page's server function. The read is in
// ledger.server.ts; this validates the input and uses the year summary's
// dependencies, which check the session, and the sharing repository for
// whether the user may set one-off months.
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { propertyRefInput } from '#/features/recurring-amounts/schemas'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { yearSummaryDeps } from '#/features/year-summary/deps.server'
import { getRequestContext } from '#/server/platform/context.server'
import { getLedgerView } from './ledger.server'

const ledgerInput = propertyRefInput.extend({
  year: z.number().int().min(2000).max(2100).optional(),
})

export const getLedger = createServerFn({ method: 'GET' })
  .validator(ledgerInput)
  .handler(async ({ data }) =>
    getLedgerView(
      {
        ...(await yearSummaryDeps()),
        sharing: sharingRepository(getRequestContext().db),
      },
      data.propertyId,
      data.year,
    ),
  )
