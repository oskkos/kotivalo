// The server functions of the charge invoice reading (openspec:
// charge-invoice-reading). The logic is in the *.server.ts files; these check
// the session, wire in the request context and validate the input.
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { changeNotifier } from '#/features/change-notifications/send.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { readingChoiceRepository } from '#/features/receipt-reading/reading-choice.repository.server'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { usageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import { getRequestContext } from '#/server/platform/context.server'
import { consumeLimit } from '#/server/platform/limits.server'
import { acceptChargeInvoice as accept } from './accept.server'
import { saveChargeInvoiceCorrections as saveCorrections } from './corrections.server'
import { readingRepository } from './reading.repository.server'
import {
  readChargeInvoice as read,
  rereadChargeInvoice as reread,
} from './reading.server'
import {
  acceptChargeInvoiceInput,
  chargeInvoiceRefInput,
  saveCorrectionsInput,
} from './schemas'
import {
  getChargeInvoice as getView,
  getReadingOffer as getOffer,
  type ChargeInvoiceDeps,
} from './view.server'

/** The signed-in user's dependencies; without a session this throws. */
async function chargeInvoiceDeps(): Promise<ChargeInvoiceDeps> {
  const context = getRequestContext()
  const session = await context.auth.getSession()
  if (!session) {
    throw new Error('Not signed in')
  }
  const now = () => new Date()
  return {
    userId: session.user.id,
    db: context.db,
    sharing: sharingRepository(context.db),
    plans: planRepository(context.db),
    choice: readingChoiceRepository(context.db),
    readings: readingRepository(context.db),
    recurring: recurringAmountRepository(context.db),
    usage: usageChargeRepository(context.db),
    tenancies: tenancyRepository(context.db),
    properties: propertyRepository(context.db),
    ownership: ownershipRepository(context.db),
    storage: context.storage,
    changes: changeRepository(context.db),
    notify: changeNotifier(context),
    ai: context.ai,
    consumeLimit: (key, rule, amount) =>
      consumeLimit(context.db, key, rule, now(), amount),
    log: context.log,
    now,
  }
}

/** What the card shows for a document. */
export const getChargeInvoice = createServerFn({ method: 'GET' })
  .validator(chargeInvoiceRefInput)
  .handler(async ({ data }) =>
    getView(await chargeInvoiceDeps(), data.propertyId, data.documentId),
  )

/** Reads the document's file, once. */
export const readChargeInvoice = createServerFn({ method: 'POST' })
  .validator(chargeInvoiceRefInput)
  .handler(async ({ data }) => read(await chargeInvoiceDeps(), data))

/** Reads the file again after the allowance cut the first reading short. */
export const rereadChargeInvoice = createServerFn({ method: 'POST' })
  .validator(chargeInvoiceRefInput)
  .handler(async ({ data }) => reread(await chargeInvoiceDeps(), data))

/** Stores the user's corrections of the reading. */
export const saveChargeInvoiceCorrections = createServerFn({ method: 'POST' })
  .validator(saveCorrectionsInput)
  .handler(async ({ data }) => saveCorrections(await chargeInvoiceDeps(), data))

/** Accepts the suggestion the user saw. */
export const acceptChargeInvoice = createServerFn({ method: 'POST' })
  .validator(acceptChargeInvoiceInput)
  .handler(async ({ data }) => accept(await chargeInvoiceDeps(), data))

/** Whether the add form offers to read a charge invoice, and the user's choice. */
export const getChargeReadingOffer = createServerFn({ method: 'GET' })
  .validator(z.object({ propertyId: z.string().min(1).max(64) }))
  .handler(async ({ data }) =>
    getOffer(await chargeInvoiceDeps(), data.propertyId),
  )
