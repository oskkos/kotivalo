// Server function for what needs attention on the flats list (openspec:
// attention). The logic is in attention.server.ts; this checks the session
// and wires in the request context.
import { createServerFn } from '@tanstack/react-start'
import { depositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { rentPaymentRepository } from '#/features/rent-payments/rent-payment.repository.server'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { INTL_LOCALES } from '#/lib/format'
import { getLocale } from '#/paraglide/runtime.js'
import { getRequestContext } from '#/server/platform/context.server'
import { getAttention as attention } from './attention.server'

export const getAttention = createServerFn({ method: 'GET' }).handler(
  async () => {
    const context = getRequestContext()
    const session = await context.auth.getSession()
    if (!session) {
      throw new Error('Not signed in')
    }
    return attention({
      userId: session.user.id,
      properties: propertyRepository(context.db),
      plan: planRepository(context.db),
      tenancies: tenancyRepository(context.db),
      payments: rentPaymentRepository(context.db),
      amounts: recurringAmountRepository(context.db),
      depositReturns: depositReturnRepository(context.db),
      ownership: ownershipRepository(context.db),
      locale: INTL_LOCALES[getLocale()],
      now: () => new Date(),
    })
  },
)
