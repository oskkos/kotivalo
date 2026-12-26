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
import { saveSummaryCorrections as saveSummary } from './summary-corrections.server'
import { readingRepository } from './reading.repository.server'
import {
  attachReading as attach,
  readChargeInvoice as read,
  readPaper as readFile,
  rereadChargeInvoice as reread,
} from './reading.server'
import {
  acceptChargeInvoiceInput,
  attachReadingInput,
  chargeInvoiceRefInput,
  readPaperInput,
  saveCorrectionsInput,
  saveSummaryInput,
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

/** The flat, the kind and the file of the form's FormData; anything else is a bug. */
function readPaperForm(data: unknown): {
  propertyId: string
  kind: string
  file: File
} {
  if (!(data instanceof FormData)) {
    throw new Error('Expected form data')
  }
  const parsed = readPaperInput.parse({
    propertyId: data.get('propertyId'),
    kind: data.get('kind'),
  })
  const file = data.get('file')
  if (typeof file === 'string' || !file || file.size === 0) {
    throw new Error('Reading needs a file')
  }
  return { ...parsed, file }
}

/**
 * Reads a housing company paper's file chosen on the add document form,
 * before the document is saved. Nothing is stored; the reading comes back
 * sealed. A file too large to read is refused by its size before its bytes
 * are read.
 */
export const readPaper = createServerFn({ method: 'POST' })
  .validator(readPaperForm)
  .handler(async ({ data }) => {
    const deps = await chargeInvoiceDeps()
    const { file } = data
    return readFile(
      { ...deps, seal: getRequestContext().seal },
      {
        propertyId: data.propertyId,
        kind: data.kind,
        upload: {
          size: file.size,
          bytes: async () => new Uint8Array(await file.arrayBuffer()),
        },
      },
    )
  })

/** Stores a reading that came after its document was saved. */
export const attachReading = createServerFn({ method: 'POST' })
  .validator(attachReadingInput)
  .handler(async ({ data }) =>
    attach(
      { ...(await chargeInvoiceDeps()), seal: getRequestContext().seal },
      {
        propertyId: data.propertyId,
        documentId: data.documentId,
        sealed: data.reading,
      },
    ),
  )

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

/** Stores the user's corrections of a paper's summary and dates. */
export const saveSummaryCorrections = createServerFn({ method: 'POST' })
  .validator(saveSummaryInput)
  .handler(async ({ data }) => saveSummary(await chargeInvoiceDeps(), data))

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
