// The D1 queries of one page load of the flats list. During SSR every server
// function of the page runs in one Worker invocation, so their queries add up
// against one limit (features/reminders/limits.ts).
import { env, withEnv } from 'cloudflare:workers'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { planRepository } from '#/features/plus/plan.repository.server'
import { TERMS_VERSION } from '#/features/privacy/version'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { D1_FREE_QUERIES_PER_INVOCATION } from '#/features/reminders/limits'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { createAuth } from '#/server/platform/auth.server'
import { createDb } from '#/server/platform/db.server'
import { setTestRequest } from '#/test/tanstack-start-server'
import { emptyTables } from '#/test/users.server'
import { Route } from './index'
import { tenantNamed } from '#/test/tenants'

// Outside a build a server function has no server to call: run its handler.
vi.mock('@tanstack/react-start', async (importOriginal) => {
  const builder = {
    validator: () => builder,
    handler: (run: unknown) => run,
  }
  return {
    ...(await importOriginal<typeof import('@tanstack/react-start')>()),
    createServerFn: () => builder,
  }
})

// A list of its own: the real one has a big entry for everyone on top, so it
// can't have only a Plus feature unseen, the one case that asks the database.
vi.mock('#/features/whats-new/entries', () => ({
  ENTRIES: [
    { id: 'plus', month: '2027-01', size: 'big', plus: true, guide: 'tilasto' },
    { id: 'old', month: '2026-12', size: 'improvement', plus: false },
  ],
}))

const DAY = 24 * 60 * 60 * 1000
/** Left free on the page, for the next feature that adds a query to it. */
const HEADROOM = 10

const db = createDb(env.DB)
const now = new Date()

/** Annika signed in, with a let flat whose rent, fee and charge are set. */
async function letFlat(): Promise<{ userId: string; cookie: string }> {
  let cookie = ''
  const auth = createAuth({
    db,
    secret: env.BETTER_AUTH_SECRET ?? '',
    baseURL: 'http://localhost:3000',
    headers: () => new Headers(),
    onResponseHeaders: (headers) => {
      cookie = headers
        .getSetCookie()
        .map((line) => line.split(';')[0])
        .join('; ')
    },
  })
  const signedIn = await auth.signInWithCode(
    'annika@example.com',
    await auth.createSignInCode('annika@example.com'),
    'fi',
  )
  if (!signedIn.ok) {
    throw new Error('The sign-in failed')
  }
  const actorId = signedIn.user.id
  await env.DB.prepare('UPDATE user SET name = ?, terms_version = ?')
    .bind('Annika', TERMS_VERSION)
    .run()
  const { id: propertyId } = await propertyRepository(db).create(
    actorId,
    {
      streetAddress: 'Kuusikuja 3 B 12',
      postcode: '33100',
      city: 'Tampere',
      roomCount: 2,
      floorArea: 485,
    },
    now,
    '2025-01-01',
  )
  await recurringAmountRepository(db).setAmount({
    propertyId,
    actorId,
    latestStart: null,
    from: '2025-01-01',
    kind: 'maintenance_charge',
    amount: 25000,
  })
  const tenancies = tenancyRepository(db)
  const tenancyId =
    (await tenancies.create(
      actorId,
      propertyId,
      {
        tenants: [tenantNamed('Aino Koski')],

        contractType: 'open_ended',
        contractMade: '2025-01-01',
        validFrom: '2025-01-01',
        termEnd: null,
        dueDay: 5,
      },
      now,
    )) ?? ''
  await tenancies.setRent({
    actorId,
    propertyId,
    tenancyId,
    amount: 89000,
    from: '2025-01-01',
    latestStart: null,
  })
  const fee = await tenancies.addFee({
    actorId,
    propertyId,
    tenancyId,
    kind: 'parking',
    basis: 'fixed',
    description: null,
    amount: 2000,
    from: '2025-01-01',
  })
  expect(fee).not.toBeNull()
  return { userId: actorId, cookie }
}

/** The part of the loader's data the test reads. */
interface PageData {
  flats: { attention: { items: unknown[] } } | null
}

/** Loads `/` as the server does, and what the load asked of the database. */
async function loadPage(cookie: string) {
  const counter = { queries: 0, sessionReads: 0 }
  // Read before `withEnv` puts the counting one in its place.
  const real = env.DB
  const counted = Object.assign(Object.create(real) as D1Database, {
    prepare: (query: string) => {
      counter.queries += 1
      counter.sessionReads += query.includes('from "session"') ? 1 : 0
      return real.prepare(query)
    },
  })
  setTestRequest(new Request('http://localhost:3000/', { headers: { cookie } }))
  const options = Route.options as unknown as {
    beforeLoad: (args: {
      location: { pathname: string; href: string }
    }) => Promise<{ user: unknown }>
    loader: (args: { context: { user: unknown } }) => Promise<PageData>
  }
  const data = await (withEnv({ ...env, DB: counted }, async () => {
    const context = await options.beforeLoad({
      location: { pathname: '/', href: '/' },
    })
    return options.loader({ context })
  }) as Promise<PageData>)
  return { data, counter }
}

beforeEach(async () => {
  await emptyTables(
    'tenancies',
    'recurring_amounts',
    'ownership_periods',
    'property_access',
    'properties',
    'plus_subscriptions',
    'session',
    'verification',
    'user',
  )
})

describe('The D1 queries of loading the flats list', () => {
  test('a page load stays under the free limit, with headroom', async () => {
    const { cookie } = await letFlat()
    const { data, counter } = await loadPage(cookie)

    // The whole page was loaded: the rent is unpaid.
    expect(data.flats?.attention.items.length).toBeGreaterThan(0)
    expect(counter.sessionReads).toBe(1)
    expect(counter.queries).toBeLessThanOrEqual(
      D1_FREE_QUERIES_PER_INVOCATION - HEADROOM,
    )
  })

  test('also when the session is due its daily refresh', async () => {
    const { cookie } = await letFlat()
    await env.DB.prepare('UPDATE session SET expires_at = ?')
      .bind(now.getTime() + 28 * DAY)
      .run()
    const { data, counter } = await loadPage(cookie)

    expect(data).not.toBeNull()
    expect(counter.queries).toBeLessThanOrEqual(
      D1_FREE_QUERIES_PER_INVOCATION - HEADROOM,
    )
  })

  test('also when only a Plus entry of what is new is unseen', async () => {
    const { cookie } = await letFlat()
    await env.DB.prepare("UPDATE user SET whats_new_seen = 'old'").run()
    const { data, counter } = await loadPage(cookie)

    expect(data).not.toBeNull()
    expect(counter.queries).toBeLessThanOrEqual(
      D1_FREE_QUERIES_PER_INVOCATION - HEADROOM,
    )
  })

  test('the plan summary reads whether the user has Plus once', async () => {
    const { userId } = await letFlat()
    const prepare = vi.fn((query: string) => env.DB.prepare(query))
    const counted = Object.assign(Object.create(env.DB) as D1Database, {
      prepare,
    })
    await planRepository(createDb(counted)).summary(userId)
    expect(prepare).toHaveBeenCalledTimes(2)
  })
})
