import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { userRepository } from '#/features/authentication/user.repository.server'
import { planRepository } from '#/features/plus/plan.repository.server'
import { EmailError } from '#/server/email/email'
import {
  changeFakeSubscription,
  createFakeBilling,
  fakeProvider,
} from '#/server/platform/billing-fake.server'
import { createDb } from '#/server/platform/db.server'
import { consumeLimit } from '#/server/platform/limits.server'
import {
  createCaptureLogger,
  type LogLine,
} from '#/server/platform/logger.server'
import {
  capturedEmails,
  createCaptureSender,
} from '#/server/platform/mailer.server'
import { grantPlus } from '#/test/plus'
import { addTestUser, emptyTables } from '#/test/users.server'
import { billingRepository } from './billing.repository.server'
import {
  getSubscription,
  openManagement,
  refreshSubscription,
  startPurchase,
  type SubscriptionDeps,
} from './subscription.server'
import { MAX_EVENT_BYTES, webhookResponse } from './webhook.server'

const db = createDb(env.DB)
const subscriptions = billingRepository(db)
const plans = planRepository(db)
let clock = 0
let lines: LogLine[] = []
let deps: SubscriptionDeps

/** Each look at the clock is a second later, as readings are in real life. */
const now = () => new Date((clock += 1000))

beforeEach(async () => {
  await emptyTables('rate_limit', 'plus_billing', 'plus_subscriptions', 'user')
  await addTestUser('annika')
  capturedEmails.clear()
  fakeProvider.reset()
  clock = Date.UTC(2027, 0, 10, 12, 0, 0)
  fakeProvider.setClock(() => new Date(clock))
  const capture = createCaptureLogger()
  lines = capture.lines
  deps = {
    userId: 'annika',
    email: 'annika@example.com',
    locale: 'fi',
    billing: createFakeBilling(),
    subscriptions,
    plans,
    users: userRepository(db),
    sendEmail: createCaptureSender(),
    log: capture.log,
    consumeLimit: (key, rule) => consumeLimit(db, key, rule),
    appUrl: 'https://app.test',
    now,
  }
})

const events = () => lines.map((line) => line.event)
const customerId = () => fakeProvider.customerOf('annika')?.id ?? 'missing'
const subscriptionId = () =>
  fakeProvider.subscriptions(customerId()).at(-1)?.id ?? 'missing'
const orderEmails = () =>
  capturedEmails.all().filter((email) => email.to === 'annika@example.com')

/** An event about the customer reaches the webhook. */
async function deliver(
  options: { secret?: string; at?: Date; customer?: string } = {},
  overrides: Partial<SubscriptionDeps> = {},
): Promise<number> {
  const { body, signature } = await fakeProvider.eventFor(
    options.customer ?? customerId(),
    options,
  )
  const response = await webhookResponse(
    new Request('https://app.test/api/stripe/webhook', {
      method: 'POST',
      body,
      headers: { 'stripe-signature': signature },
    }),
    { ...deps, ...overrides },
  )
  return response.status
}

/** Annika starts a purchase and pays; nothing has told the app yet. */
async function pay(outcome: 'paid' | 'unconfirmed' = 'paid') {
  expect(await startPurchase(deps, 'year')).toMatchObject({ ok: true })
  fakeProvider.payOpenSession(customerId(), outcome)
}

describe('Where Kotivalo Plus is sold', () => {
  test('A purchase is refused when nothing is sold', async () => {
    const result = await startPurchase({ ...deps, billing: undefined }, 'year')

    expect(result).toEqual({ ok: false, reason: 'plus_not_for_sale' })
    expect(await subscriptions.findByUser('annika')).toBeUndefined()
    expect(fakeProvider.customers()).toEqual([])
    expect(events()).toEqual(['plus.purchase_refused'])
  })

  test('The webhook is closed when nothing is sold', async () => {
    await pay()

    expect(await deliver({}, { billing: undefined })).toBe(404)
    expect(await plans.hasPlus('annika')).toBe(false)
  })

  test('a closed sale shows and refreshes nothing', async () => {
    const closed = { ...deps, billing: undefined }

    expect(await getSubscription(closed)).toEqual({
      forSale: false,
      hasPlus: false,
      subscription: null,
      confirming: false,
    })
    expect(await refreshSubscription(closed)).toEqual({ ok: true })
    expect(await openManagement(closed)).toEqual({
      ok: false,
      reason: 'plus_not_for_sale',
    })
  })
})

describe('Paying for Kotivalo Plus', () => {
  test("A user with Plus can't start a purchase", async () => {
    await grantPlus('annika')

    expect(await startPurchase(deps, 'year')).toEqual({
      ok: false,
      reason: 'plus_already_active',
    })
    expect(fakeProvider.customers()).toEqual([])
  })

  test('Starting again closes the earlier payment page', async () => {
    await startPurchase(deps, 'year')
    await startPurchase(deps, 'month')

    expect(fakeProvider.customers()).toHaveLength(1)
    const open = fakeProvider.openSessions(customerId())
    expect(open.map((session) => session.interval)).toEqual(['month'])
    expect(open[0].submitMessage).toContain('4,90')
  })

  test('The eleventh start in an hour is refused', async () => {
    for (let start = 0; start < 10; start++) {
      expect(await startPurchase(deps, 'year')).toMatchObject({ ok: true })
    }

    expect(await startPurchase(deps, 'year')).toEqual({
      ok: false,
      reason: 'limit_reached',
    })
  })

  test("The payment provider can't be reached", async () => {
    fakeProvider.fail('unavailable')

    expect(await startPurchase(deps, 'year')).toEqual({
      ok: false,
      reason: 'payment_unavailable',
    })
    expect(await plans.hasPlus('annika')).toBe(false)
    expect(await subscriptions.findByUser('annika')).toBeUndefined()
    expect(events()).toEqual(['plus.payment_provider_failed'])
  })

  test('a payment whose event has not arrived is not made twice', async () => {
    await pay()

    expect(await startPurchase(deps, 'year')).toEqual({
      ok: false,
      reason: 'plus_already_active',
    })
    expect(await plans.hasPlus('annika')).toBe(true)
    expect(fakeProvider.openSessions(customerId())).toEqual([])
  })

  test('the return from the payment page gives Plus without an event', async () => {
    await pay()

    expect(await refreshSubscription(deps)).toEqual({ ok: true })
    expect(await getSubscription(deps)).toEqual({
      forSale: true,
      hasPlus: true,
      confirming: false,
      subscription: {
        interval: 'year',
        amount: 4900,
        startedOn: '2027-01-10',
        renewsOn: '2028-01-10',
        endsOn: null,
        paymentFailed: false,
        canWithdraw: true,
      },
    })
  })

  test('the twenty-first return in an hour is refused', async () => {
    await pay()
    for (let visit = 0; visit < 20; visit++) {
      expect(await refreshSubscription(deps)).toEqual({ ok: true })
    }

    expect(await refreshSubscription(deps)).toEqual({
      ok: false,
      reason: 'limit_reached',
    })
  })
})

describe('Plus follows the paid subscription', () => {
  test('A paid subscription gives Plus', async () => {
    await pay()

    expect(await deliver()).toBe(200)

    expect(await plans.hasPlus('annika')).toBe(true)
    expect(events()).toContain('plus.subscription_started')
  })

  test('Plus stays while the payment is retried', async () => {
    await pay()
    await deliver()
    changeFakeSubscription(subscriptionId(), 'fail_renewal')

    expect(await deliver()).toBe(200)

    expect(await plans.hasPlus('annika')).toBe(true)
    expect(events()).toContain('plus.payment_failed')
    expect((await getSubscription(deps)).subscription?.paymentFailed).toBe(true)
  })

  test('Plus ends when the retries run out', async () => {
    await pay()
    await deliver()
    changeFakeSubscription(subscriptionId(), 'give_up')

    expect(await deliver()).toBe(200)

    expect(await plans.hasPlus('annika')).toBe(false)
    expect(events()).toContain('plus.subscription_ended')
    expect((await getSubscription(deps)).subscription).toBeNull()
  })

  test('An unfinished first payment gives no Plus', async () => {
    await pay('unconfirmed')

    expect(await deliver()).toBe(200)

    expect(await getSubscription(deps)).toMatchObject({
      hasPlus: false,
      confirming: true,
    })
    expect(orderEmails()).toEqual([])
  })

  test('Events in the wrong order', async () => {
    await pay()
    await deliver()
    changeFakeSubscription(subscriptionId(), 'give_up')

    // Both events read the same state, whichever arrives first.
    expect(await deliver()).toBe(200)
    expect(await deliver()).toBe(200)

    expect(await plans.hasPlus('annika')).toBe(false)
  })

  test('A wrong signature is refused', async () => {
    await pay()

    expect(await deliver({ secret: 'whsec_other' })).toBe(400)
    expect(await plans.hasPlus('annika')).toBe(false)
    expect(events()).toContain('plus.event_refused')
  })

  test('An old signature is refused', async () => {
    await pay()

    expect(await deliver({ at: new Date(clock - 6 * 60 * 1000) })).toBe(400)
    expect(await plans.hasPlus('annika')).toBe(false)
  })

  test('A failed reading is tried again', async () => {
    await pay()
    await deliver()
    fakeProvider.fail('unavailable')

    expect(await deliver()).toBe(500)

    expect(await plans.hasPlus('annika')).toBe(true)
    expect(events()).toContain('plus.payment_provider_failed')
  })

  test('an event about an unknown customer is answered and changes nothing', async () => {
    expect(await deliver({ customer: 'cus_unknown' })).toBe(200)
    expect(lines).toEqual([])
  })

  test('an event that is too large is refused unread', async () => {
    const response = await webhookResponse(
      new Request('https://app.test/api/stripe/webhook', {
        method: 'POST',
        body: 'x'.repeat(MAX_EVENT_BYTES + 1),
      }),
      deps,
    )

    expect(response.status).toBe(400)
  })

  test('two subscriptions raise an error for the operator', async () => {
    await pay()
    const { url } = (await deps.billing?.openCheckout({
      customerId: customerId(),
      interval: 'month',
      locale: 'fi',
      successUrl: 'https://app.test/plus/ready',
      cancelUrl: 'https://app.test/plus',
    })) ?? { url: '' }
    expect(url).not.toBe('')
    clock += 60_000
    fakeProvider.payOpenSession(customerId())

    await deliver()

    expect(lines).toContainEqual(
      expect.objectContaining({
        level: 'error',
        event: 'plus.double_subscription',
      }),
    )
    // The newest one is kept.
    expect((await getSubscription(deps)).subscription?.interval).toBe('month')
  })

  test('no line holds an address or an amount', async () => {
    await pay()
    await deliver()

    expect(JSON.stringify(lines)).not.toMatch(/@|4900/)
  })
})

describe('The order confirmation email', () => {
  test('The confirmation is sent once', async () => {
    await pay()

    await refreshSubscription(deps)
    await deliver()
    await deliver()

    expect(orderEmails()).toHaveLength(1)
  })

  test('A failed confirmation is sent later', async () => {
    await pay()
    const failing = {
      sendEmail: () => Promise.reject(new EmailError('quota', 'Used up')),
    }

    expect(await deliver({}, failing)).toBe(500)
    expect(await plans.hasPlus('annika')).toBe(true)
    expect(events()).toContain('plus.confirmation_failed')

    expect(await deliver()).toBe(200)
    expect(orderEmails()).toHaveLength(1)
  })

  test('a renewal sends nothing', async () => {
    await pay()
    await deliver()
    changeFakeSubscription(subscriptionId(), 'fail_renewal')
    await deliver()
    changeFakeSubscription(subscriptionId(), 'recover')
    await deliver()

    expect(orderEmails()).toHaveLength(1)
  })
})

describe('Managing the subscription', () => {
  test('opens the management page of the own subscription only', async () => {
    await addTestUser('jussi')
    await pay()
    await deliver()

    expect(await openManagement(deps)).toMatchObject({ ok: true })
    await expect(openManagement({ ...deps, userId: 'jussi' })).rejects.toThrow(
      'no subscription',
    )
  })

  test('a planned end is shown and Plus stays', async () => {
    await pay()
    await deliver()
    changeFakeSubscription(subscriptionId(), 'end_at_period_end')
    await refreshSubscription(deps)

    expect(await getSubscription(deps)).toMatchObject({
      hasPlus: true,
      subscription: { endsOn: '2028-01-10' },
    })
  })
})
