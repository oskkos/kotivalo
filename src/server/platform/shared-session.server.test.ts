import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import type { Auth, AuthSession } from '#/server/auth/auth'
import { setTestRequest, testCookies } from '#/test/tanstack-start-server'
import { emptyTables } from '#/test/users.server'
import { createAuth } from './auth.server'
import { getRequestContext } from './context.server'
import { createDb } from './db.server'
import { currentLogContext, runWithLogContext } from './log-context.server'
import { withSharedSession } from './shared-session.server'

const DAY = 24 * 60 * 60 * 1000

const sessionOf = (id: string): AuthSession => ({
  id: `session-${id}`,
  user: {
    id,
    email: `${id}@example.com`,
    name: id,
    locale: 'fi',
    colorScheme: 'system',
    termsVersion: 1,
    whatsNewSeen: null,
  },
  expiresAt: new Date(0),
})

/** An `Auth` that only reads sessions, with `read`. */
const authWith = (read: () => Promise<AuthSession | null>) =>
  ({ getSession: read }) as Auth

const get = (headers: Record<string, string> = {}) =>
  new Request('http://localhost:3000/', { headers })

describe('A GET request reads its session once', () => {
  test('callers at the same time and later share one read', async () => {
    const read = vi.fn(() => Promise.resolve(sessionOf('annika')))
    const request = get()
    // Each server function has a context, and so an `Auth`, of its own.
    const first = withSharedSession(authWith(read), request)
    const second = withSharedSession(authWith(read), request)

    const together = await Promise.all([
      first.getSession(),
      second.getSession(),
    ])
    const later = await second.getSession()

    expect([...together, later].map((s) => s?.user.id)).toEqual([
      'annika',
      'annika',
      'annika',
    ])
    expect(read).toHaveBeenCalledTimes(1)
  })

  test('no session is an answer to share too', async () => {
    const read = vi.fn(() => Promise.resolve(null))
    const auth = withSharedSession(authWith(read), get())

    expect(await auth.getSession()).toBeNull()
    expect(await auth.getSession()).toBeNull()
    expect(read).toHaveBeenCalledTimes(1)
  })

  test('another request reads its own, also to the same address', async () => {
    const annika = withSharedSession(
      authWith(() => Promise.resolve(sessionOf('annika'))),
      get(),
    )
    const jussi = withSharedSession(
      authWith(() => Promise.resolve(sessionOf('jussi'))),
      get(),
    )

    const [first, second] = await Promise.all([
      annika.getSession(),
      jussi.getSession(),
    ])
    expect(first?.user.id).toBe('annika')
    expect(second?.user.id).toBe('jussi')
  })

  test('a failed read is not remembered', async () => {
    const read = vi
      .fn<() => Promise<AuthSession | null>>()
      .mockRejectedValueOnce(new Error('D1 is down'))
      .mockResolvedValue(sessionOf('annika'))
    const auth = withSharedSession(authWith(read), get())

    const together = await Promise.allSettled([
      auth.getSession(),
      auth.getSession(),
    ])
    expect(together.map((result) => result.status)).toEqual([
      'rejected',
      'rejected',
    ])
    expect((await auth.getSession())?.user.id).toBe('annika')
    expect(read).toHaveBeenCalledTimes(2)
  })

  test('a POST reads again each time, so it sees what it changed', async () => {
    const read = vi
      .fn<() => Promise<AuthSession | null>>()
      .mockResolvedValueOnce(sessionOf('annika'))
      .mockResolvedValue(null)
    const auth = withSharedSession(
      authWith(read),
      new Request('http://localhost:3000/', { method: 'POST' }),
    )

    expect((await auth.getSession())?.user.id).toBe('annika')
    expect(await auth.getSession()).toBeNull()
  })
})

describe('The request context shares the session read', () => {
  const db = createDb(env.DB)

  /** Signs in and gives the browser's cookie. */
  async function signIn(email: string): Promise<string> {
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
    const code = await auth.createSignInCode(email)
    await auth.signInWithCode(email, code, 'fi')
    return cookie
  }

  const emailNow = async () =>
    (await getRequestContext().auth.getSession())?.user.email

  beforeEach(async () => {
    await emptyTables('session', 'verification', 'user')
  })

  test('two requests with different sessions each get their own', async () => {
    const annika = await signIn('annika@example.com')
    const jussi = await signIn('jussi@example.com')

    setTestRequest(get({ cookie: annika }))
    expect(await emailNow()).toBe('annika@example.com')
    setTestRequest(get({ cookie: jussi }))
    expect(await emailNow()).toBe('jussi@example.com')
    setTestRequest(get())
    expect(await emailNow()).toBeUndefined()
  })

  test('the next request sees that the session has ended', async () => {
    const cookie = await signIn('annika@example.com')
    setTestRequest(get({ cookie }))
    expect(await emailNow()).toBe('annika@example.com')

    await env.DB.prepare('DELETE FROM session').run()

    setTestRequest(get({ cookie }))
    expect(await emailNow()).toBeUndefined()
  })

  test('a POST that signs out has no session afterwards', async () => {
    const cookie = await signIn('annika@example.com')
    setTestRequest(
      new Request('http://localhost:3000/', {
        method: 'POST',
        headers: { cookie },
      }),
    )
    expect(await emailNow()).toBe('annika@example.com')
    await getRequestContext().auth.signOut()
    expect(await emailNow()).toBeUndefined()
  })

  test('the log context gets the user', async () => {
    const cookie = await signIn('annika@example.com')
    setTestRequest(get({ cookie }))

    const { userId, session } = await runWithLogContext({}, async () => {
      await Promise.all([emailNow(), emailNow()])
      return {
        userId: currentLogContext().userId,
        session: await getRequestContext().auth.getSession(),
      }
    })
    expect(userId).toBe(session?.user.id)
    expect(userId).toBeTruthy()
  })

  test('a session due its daily refresh is refreshed once', async () => {
    const cookie = await signIn('annika@example.com')
    // Signed in two days ago: the refresh is due after one.
    const due = Date.now() + 28 * DAY
    await env.DB.prepare('UPDATE session SET expires_at = ?').bind(due).run()
    setTestRequest(get({ cookie }))

    await Promise.all([emailNow(), emailNow()])

    const row = await env.DB.prepare(
      'SELECT expires_at AS expires FROM session',
    ).first<{ expires: number }>()
    expect(row?.expires).toBeGreaterThan(due + DAY)
    expect([...testCookies().keys()].join()).toContain('session_token')
  })

  test('the demo reads the person once and keeps the role', async () => {
    await env.DB.prepare(
      "INSERT INTO user (id, name, email, email_verified, locale, created_at, updated_at) VALUES ('annika', 'Annika', 'annika.demoa1@example.com', 1, 'fi', 0, 0)",
    ).run()
    setTestRequest(get({ cookie: 'kotivalo_demo=annika', 'x-test-demo': 'a1' }))

    const [first, second] = await Promise.all([
      getRequestContext().auth.getSession(),
      getRequestContext().auth.getSession(),
    ])
    expect(first?.id).toBe('demo-annika')
    expect(second).toBe(first)
  })
})
