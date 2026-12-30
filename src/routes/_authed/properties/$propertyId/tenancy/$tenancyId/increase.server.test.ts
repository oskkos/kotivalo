// The D1 queries of one page load of the rent increase terms form when no
// index figures are kept yet, the heaviest load of the forms that need them.
// During SSR every server function of the page runs in one Worker invocation,
// so their queries add up against one limit (features/reminders/limits.ts).
import { env, withEnv } from 'cloudflare:workers'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { TERMS_VERSION } from '#/features/privacy/version'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { D1_FREE_QUERIES_PER_INVOCATION } from '#/features/reminders/limits'
import { indexFigureRepository } from '#/features/rent-increases/index-figure.repository.server'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { createAuth } from '#/server/platform/auth.server'
import { createDb } from '#/server/platform/db.server'
import { setTestRequest } from '#/test/tanstack-start-server'
import { tenantNamed } from '#/test/tenants'
import { emptyTables } from '#/test/users.server'
import { Route as Layout } from '../../../../../_authed'
import { Route } from './increase'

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

const DAY = 24 * 60 * 60 * 1000
/** Left free on the page, for the next feature that adds a query to it. */
const HEADROOM = 10
/** The months from 1951-10 to 2026-11. */
const EVERY_MONTH = 902

const db = createDb(env.DB)
const now = new Date()

/** Statistics Finland's answer with every month since October 1951. */
function everyMonth() {
  const codes = Array.from({ length: EVERY_MONTH }, (_, i) => {
    const month = 9 + i
    return `${String(1951 + Math.floor(month / 12))}M${String((month % 12) + 1).padStart(2, '0')}`
  })
  return {
    id: ['timeperiod_m', 'contentscode'],
    size: [EVERY_MONTH, 1],
    role: { time: ['timeperiod_m'] },
    dimension: {
      timeperiod_m: {
        category: {
          index: Object.fromEntries(codes.map((code, i) => [code, i])),
        },
      },
      contentscode: { category: { index: { 'khi-pisteluku': 0 } } },
    },
    value: codes.map((_, i) => 100 + i),
  }
}

/** Annika signed in, with a let flat whose rent is set. */
async function letFlat() {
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
  return { cookie, params: { propertyId, tenancyId } }
}

interface PageData {
  figures: unknown[] | { state: string } | null
}

/** Loads the page as the server does, reading Statistics Finland's figures. */
async function loadPage(
  cookie: string,
  params: { propertyId: string; tenancyId: string },
) {
  const counter = { queries: 0 }
  // Read before `withEnv` puts the counting one in its place.
  const real = env.DB
  const counted = Object.assign(Object.create(real) as D1Database, {
    prepare: (query: string) => {
      counter.queries += 1
      return real.prepare(query)
    },
    batch: (statements: D1PreparedStatement[]) => real.batch(statements),
  })
  const path = `/properties/${params.propertyId}/tenancy/${params.tenancyId}/increase`
  setTestRequest(
    new Request(`http://localhost:3000${path}`, { headers: { cookie } }),
  )
  const layout = Layout.options as unknown as {
    beforeLoad: (args: {
      location: { pathname: string; href: string }
    }) => Promise<unknown>
  }
  const page = Route.options as unknown as {
    loader: (args: { params: typeof params }) => Promise<PageData>
  }
  const data = await (withEnv(
    { ...env, DB: counted, INDEX_SOURCE: 'statfin' },
    async () => {
      await layout.beforeLoad({ location: { pathname: path, href: path } })
      return page.loader({ params })
    },
  ) as Promise<PageData>)
  return { data, counter }
}

beforeEach(async () => {
  await emptyTables(
    'index_figures',
    'rate_limit',
    'tenancies',
    'ownership_periods',
    'property_access',
    'properties',
    'session',
    'verification',
    'user',
  )
  vi.stubGlobal('fetch', () => Promise.resolve(Response.json(everyMonth())))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('The D1 queries of loading the rent increase terms form', () => {
  test('the first read of every index month stays under the free limit, with headroom', async () => {
    const { cookie, params } = await letFlat()
    const { data, counter } = await loadPage(cookie, params)

    // Every month was read and kept.
    expect(data.figures).toMatchObject({ state: 'ready' })
    expect(
      await indexFigureRepository(db).all('cost_of_living_1951'),
    ).toHaveLength(EVERY_MONTH)
    expect(counter.queries).toBeLessThanOrEqual(
      D1_FREE_QUERIES_PER_INVOCATION - HEADROOM,
    )
  })

  test('also when the session is due its daily refresh', async () => {
    const { cookie, params } = await letFlat()
    await env.DB.prepare('UPDATE session SET expires_at = ?')
      .bind(now.getTime() + 28 * DAY)
      .run()
    const { counter } = await loadPage(cookie, params)

    expect(counter.queries).toBeLessThanOrEqual(
      D1_FREE_QUERIES_PER_INVOCATION - HEADROOM,
    )
  })
})
