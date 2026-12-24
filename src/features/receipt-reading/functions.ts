// The server function that reads a receipt for the entry form (openspec:
// receipt-reading). The logic is in reading.server.ts; this checks the
// session, wires in the request context and reads the form data.
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { getLocale } from '#/paraglide/runtime.js'
import { getRequestContext } from '#/server/platform/context.server'
import { consumeLimit } from '#/server/platform/limits.server'
import { readingChoiceRepository } from './reading-choice.repository.server'
import { setReceiptReading as setReading } from './reading-choice.server'
import { readReceipt as read, type ReadingDeps } from './reading.server'

const input = z.object({ propertyId: z.string().min(1).max(64) })

/** The signed-in user's dependencies; without a session this throws. */
async function readingDeps(): Promise<ReadingDeps> {
  const context = getRequestContext()
  const session = await context.auth.getSession()
  if (!session) {
    throw new Error('Not signed in')
  }
  const now = () => new Date()
  return {
    userId: session.user.id,
    sharing: sharingRepository(context.db),
    ownership: ownershipRepository(context.db),
    plans: planRepository(context.db),
    choice: readingChoiceRepository(context.db),
    ai: context.ai,
    consumeLimit: (key, rule, amount) =>
      consumeLimit(context.db, key, rule, now(), amount),
    log: context.log,
    now,
    locale: getLocale(),
  }
}

/** Turns the reading of the signed-in user's receipts on or off. */
export const setReceiptReading = createServerFn({ method: 'POST' })
  .validator(z.object({ on: z.boolean() }))
  .handler(async ({ data }) => {
    const { userId, log, now } = await readingDeps()
    const choice = readingChoiceRepository(getRequestContext().db)
    return setReading({ userId, choice, log, now }, data.on)
  })

/** The flat and the file of the form's FormData; anything else is a bug. */
function readForm(data: unknown): { propertyId: string; receipt: File | null } {
  if (!(data instanceof FormData)) {
    throw new Error('Expected form data')
  }
  const parsed = input.parse({ propertyId: data.get('propertyId') })
  const file = data.get('receipt')
  return {
    propertyId: parsed.propertyId,
    receipt: typeof file !== 'string' && file && file.size > 0 ? file : null,
  }
}

/**
 * Reads the receipt file and answers with what the entry form may fill in. The
 * file is checked against its size before its bytes are read; it is never
 * stored.
 */
export const readReceipt = createServerFn({ method: 'POST' })
  .validator(readForm)
  .handler(async ({ data }) => {
    const deps = await readingDeps()
    if (!data.receipt) {
      throw new Error('Reading needs a file')
    }
    const file = data.receipt
    return read(deps, data.propertyId, {
      size: file.size,
      bytes: async () => new Uint8Array(await file.arrayBuffer()),
    })
  })
