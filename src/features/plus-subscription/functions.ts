// Server functions for buying and managing Kotivalo Plus (openspec:
// plus-subscription).
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { displayNameInput } from '#/features/authentication/schemas'
import { userRepository } from '#/features/authentication/user.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { getRequestContext } from '#/server/platform/context.server'
import { consumeLimit } from '#/server/platform/limits.server'
import { billingRepository } from './billing.repository.server'
import { flatsWithoutRentAccount } from './ready.server'
import { startPurchaseInput } from './schemas'
import {
  getSubscription,
  openEnding,
  openManagement,
  refreshSubscription,
  startPurchase,
  type SubscriptionDeps,
} from './subscription.server'
import { withdrawPurchase } from './withdrawal.server'

/** The signed-in user's dependencies; without a session this throws. */
async function subscriptionDeps(): Promise<SubscriptionDeps> {
  const context = getRequestContext()
  const session = await context.auth.getSession()
  if (!session) {
    throw new Error('Not signed in')
  }
  return {
    userId: session.user.id,
    email: session.user.email,
    locale: session.user.locale,
    billing: context.billing,
    plusForSale: context.plusForSale,
    subscriptions: billingRepository(context.db),
    plans: planRepository(context.db),
    users: userRepository(context.db),
    sendEmail: context.sendEmail,
    seller: context.seller,
    log: context.log,
    consumeLimit: (key, rule) => consumeLimit(context.db, key, rule),
    appUrl: new URL(getRequest().url).origin,
    now: () => new Date(),
  }
}

/** Whether Plus can be bought here, and the user's own subscription. */
export const getOwnSubscription = createServerFn({ method: 'GET' }).handler(
  async () => getSubscription(await subscriptionDeps()),
)

/**
 * Whether Plus can be bought here, for the front page's price: needs no
 * session and tells nothing about a user.
 */
export const isPlusForSale = createServerFn({ method: 'GET' }).handler(() => {
  const { billing, plusForSale } = getRequestContext()
  return billing !== undefined && plusForSale
})

/**
 * Who sells Plus, for the purchase page and the terms of sale: public, as the
 * terms are read without signing in.
 */
export const getSeller = createServerFn({ method: 'GET' }).handler(
  () => getRequestContext().seller,
)

/** Starts a purchase: the address of the payment page, or why not. */
export const startPlusPurchase = createServerFn({ method: 'POST' })
  .validator(startPurchaseInput)
  .handler(async ({ data }) =>
    startPurchase(await subscriptionDeps(), data.interval),
  )

/** The address of the provider's page for managing the subscription. */
export const openSubscriptionManagement = createServerFn({
  method: 'POST',
}).handler(async () => openManagement(await subscriptionDeps()))

/** The address of the provider's page for ending the subscription. */
export const openSubscriptionEnding = createServerFn({
  method: 'POST',
}).handler(async () => openEnding(await subscriptionDeps()))

/** Withdraws from the user's own purchase; the name goes on the notice. */
export const withdrawOwnPurchase = createServerFn({ method: 'POST' })
  .validator(displayNameInput)
  .handler(async ({ data }) =>
    withdrawPurchase(await subscriptionDeps(), data.name),
  )

/**
 * The page after buying: reads the state from the provider, then what to
 * show. A state that couldn't be read is a payment to check again, not a
 * purchase that didn't happen.
 */
export const openReadyPage = createServerFn({ method: 'POST' }).handler(
  async () => {
    const deps = await subscriptionDeps()
    const refreshed = await refreshSubscription(deps)
    const { hasPlus, confirming } = await getSubscription(deps)
    // The provider, not what is for sale: someone who paid just as new
    // purchases closed still sees that they got Plus.
    const hasProvider = deps.billing !== undefined
    if (!hasPlus) {
      const waiting = confirming || !refreshed.ok
      return {
        hasProvider,
        show: waiting ? ('confirming' as const) : ('purchase' as const),
        flats: [],
      }
    }
    const { db } = getRequestContext()
    return {
      hasProvider,
      show: 'ready' as const,
      flats: await flatsWithoutRentAccount({
        userId: deps.userId,
        properties: propertyRepository(db),
        tenancies: tenancyRepository(db),
        now: deps.now,
      }),
    }
  },
)

/** Reads the state from the provider after returning from its pages. */
export const refreshOwnSubscription = createServerFn({
  method: 'POST',
}).handler(async () => refreshSubscription(await subscriptionDeps()))
