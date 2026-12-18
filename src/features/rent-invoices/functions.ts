// Server functions for the rent account and the rent invoices, called by the
// Tenancy page's card and dialogs. The logic is in rent-invoices.server.ts;
// these validate the input with the shared schemas, check the session and
// wire in the request context.
import { createServerFn } from '@tanstack/react-start'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { changeNotifier } from '#/features/change-notifications/send.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { propertyRefInput, tenancyRefInput } from '#/features/tenancies/schemas'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { getRequestContext } from '#/server/platform/context.server'
import {
  getRentInvoiceCard as getCard,
  getRentInvoiceData as getData,
  setRentAccount as setAccount,
  type RentInvoiceDeps,
} from './rent-invoices.server'
import { setRentAccountInput } from './schemas'

/** 8 random digits, the first 1–9. */
function randomReferenceBase(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  return Array.from(bytes, (byte, i) =>
    i === 0 ? (byte % 9) + 1 : byte % 10,
  ).join('')
}

/**
 * The signed-in user's dependencies. Pages are protected by the signed-in
 * layout, endpoints are not: without a session this throws.
 */
async function rentInvoiceDeps(): Promise<RentInvoiceDeps> {
  const context = getRequestContext()
  const session = await context.auth.getSession()
  if (!session) {
    throw new Error('Not signed in')
  }
  return {
    userId: session.user.id,
    tenancies: tenancyRepository(context.db),
    sharing: sharingRepository(context.db),
    properties: propertyRepository(context.db),
    plans: planRepository(context.db),
    log: context.log,
    changes: changeRepository(context.db),
    notify: changeNotifier(context),
    now: () => new Date(),
    randomBase: randomReferenceBase,
  }
}

export const getRentInvoiceCard = createServerFn({ method: 'GET' })
  .validator(propertyRefInput)
  .handler(async ({ data }) =>
    getCard(await rentInvoiceDeps(), data.propertyId),
  )

export const getRentInvoiceData = createServerFn({ method: 'GET' })
  .validator(tenancyRefInput)
  .handler(async ({ data }) =>
    getData(await rentInvoiceDeps(), data.propertyId, data.tenancyId),
  )

export const setRentAccount = createServerFn({ method: 'POST' })
  .validator(setRentAccountInput)
  .handler(async ({ data }) =>
    setAccount(await rentInvoiceDeps(), data.propertyId, data.tenancyId, {
      iban: data.iban,
      holder: data.holder,
    }),
  )
