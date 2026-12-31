import { env } from 'cloudflare:workers'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, test } from 'vitest'
import { session, user, verification } from '#/server/db/schema'
import { testBrowser } from '#/test/auth-browser.server'
import { createCaptureLogger } from './logger.server'
import { createDb } from './db.server'

const db = createDb(env.DB)

const browser = () => testBrowser(db)

beforeEach(async () => {
  await db.delete(session)
  await db.delete(verification)
  await db.delete(user)
})

describe('Better Auth on D1', () => {
  test('a code signs in a new address and creates the account in its language', async () => {
    const { auth } = browser()
    const code = await auth.createSignInCode('Uusi@Example.com')
    expect(code).toMatch(/^\d{6}$/)

    const result = await auth.signInWithCode('uusi@example.com', code, 'sv')

    const rows = await db.select().from(user)
    expect(rows).toHaveLength(1)
    const row = rows.at(0)
    expect(row).toMatchObject({ email: 'uusi@example.com', locale: 'sv' })
    expect(row?.id).toMatch(/^[0-9a-f-]{36}$/)
    expect(result).toEqual({
      ok: true,
      user: {
        id: row?.id,
        email: 'uusi@example.com',
        name: '',
        locale: 'sv',
        colorScheme: 'system',
        termsVersion: null,
        whatsNewSeen: null,
      },
    })
    expect(row?.colorScheme).toBe('system')
  })

  test('an existing account keeps its language', async () => {
    const first = browser().auth
    await first.signInWithCode(
      'omistaja@example.com',
      await first.createSignInCode('omistaja@example.com'),
      'en',
    )
    const second = browser().auth
    const result = await second.signInWithCode(
      'omistaja@example.com',
      await second.createSignInCode('omistaja@example.com'),
      'fi',
    )
    expect(result.ok && result.user.locale).toBe('en')
    expect(await db.select().from(user)).toHaveLength(1)
    expect(await second.findLocale('Omistaja@example.com')).toBe('en')
  })

  test('logs a new account once, not later sign-ins', async () => {
    const { log, lines } = createCaptureLogger()
    for (let i = 0; i < 2; i++) {
      const { auth } = testBrowser(db, log)
      await auth.signInWithCode(
        'uusi@example.com',
        await auth.createSignInCode('uusi@example.com'),
        'sv',
      )
    }
    const created = lines.filter(
      (l) => l.event === 'authentication.account_created',
    )
    expect(created).toEqual([
      expect.objectContaining({ level: 'info', locale: 'sv' }),
    ])
    expect(created[0]?.userId).toMatch(/^[0-9a-f-]{36}$/)
    expect(JSON.stringify(lines)).not.toContain('uusi@example.com')
  })

  test('a wrong code does not sign in', async () => {
    const { auth } = browser()
    const code = await auth.createSignInCode('uusi@example.com')
    const wrong = code === '000000' ? '111111' : '000000'
    expect(await auth.signInWithCode('uusi@example.com', wrong, 'fi')).toEqual({
      ok: false,
      failure: 'code_wrong',
    })
    expect(await db.select().from(user)).toHaveLength(0)
  })

  test('the session lasts until signing out', async () => {
    const { auth, jar } = browser()
    await auth.signInWithCode(
      'uusi@example.com',
      await auth.createSignInCode('uusi@example.com'),
      'fi',
    )
    expect(jar.size).toBeGreaterThan(0)

    const current = await auth.getSession()
    if (!current) {
      throw new Error('expected a session')
    }
    expect(current.user.email).toBe('uusi@example.com')
    const days = (current.expiresAt.getTime() - Date.now()) / 86_400_000
    expect(days).toBeCloseTo(30, 0)

    await auth.signOut()
    expect(await auth.getSession()).toBeNull()
    const rows = await db
      .select()
      .from(session)
      .where(eq(session.userId, current.user.id))
    expect(rows).toHaveLength(0)
  })

  test('without a session cookie there is no session', async () => {
    expect(await browser().auth.getSession()).toBeNull()
  })

  test('findLocale is null for an address without an account', async () => {
    expect(await browser().auth.findLocale('ei@example.com')).toBeNull()
  })
})

describe('The account deletion code', () => {
  const wrongOf = (code: string) => (code === '000000' ? '111111' : '000000')

  /** An account with the address, signed in once. */
  async function account(email: string) {
    const { auth } = browser()
    await auth.signInWithCode(email, await auth.createSignInCode(email), 'fi')
    return auth
  }

  test('the code it sent checks', async () => {
    const auth = await account('annika@example.com')
    const code = await auth.createDeletionCode('Annika@example.com')
    expect(code).toMatch(/^\d{6}$/)

    expect(await auth.checkDeletionCode('annika@example.com', code)).toEqual({
      ok: true,
    })
  })

  test('a wrong code is refused', async () => {
    const auth = await account('annika@example.com')
    const code = await auth.createDeletionCode('annika@example.com')

    expect(
      await auth.checkDeletionCode('annika@example.com', wrongOf(code)),
    ).toEqual({ ok: false, failure: 'code_wrong' })
  })

  test('an expired code is refused', async () => {
    const auth = await account('annika@example.com')
    const code = await auth.createDeletionCode('annika@example.com')
    await db
      .update(verification)
      .set({ expiresAt: new Date(Date.now() - 1000) })

    expect(await auth.checkDeletionCode('annika@example.com', code)).toEqual({
      ok: false,
      failure: 'code_expired',
    })
  })

  test('the sixth try is refused, even with the right code', async () => {
    const auth = await account('annika@example.com')
    const code = await auth.createDeletionCode('annika@example.com')
    for (let i = 0; i < 5; i++) {
      expect(
        await auth.checkDeletionCode('annika@example.com', wrongOf(code)),
      ).toEqual({ ok: false, failure: 'code_wrong' })
    }

    expect(await auth.checkDeletionCode('annika@example.com', code)).toEqual({
      ok: false,
      failure: 'code_attempts_used',
    })
  })

  test('a sign-in code is code_wrong as a deletion code', async () => {
    const auth = await account('annika@example.com')
    const signInCode = await auth.createSignInCode('annika@example.com')

    expect(
      await auth.checkDeletionCode('annika@example.com', signInCode),
    ).toEqual({ ok: false, failure: 'code_wrong' })
  })

  test('a deletion code is code_wrong when signing in', async () => {
    const auth = await account('annika@example.com')
    const deletionCode = await auth.createDeletionCode('annika@example.com')

    expect(
      await browser().auth.signInWithCode(
        'annika@example.com',
        deletionCode,
        'fi',
      ),
    ).toEqual({ ok: false, failure: 'code_wrong' })
  })

  test('the codes are under the identifiers codeIdentifiers gives', async () => {
    const auth = await account('annika@example.com')
    await auth.createSignInCode('annika@example.com')
    await auth.createDeletionCode('annika@example.com')
    await auth.createEmailChangeCode('annika@example.com')

    const stored = (await db.select().from(verification)).map(
      (row) => row.identifier,
    )
    expect(stored.sort()).toEqual(
      auth.codeIdentifiers('Annika@example.com').sort(),
    )
  })
})

describe('A deleted account gets no session', () => {
  test("a deleted user's sign-in is refused", async () => {
    const { auth } = browser()
    await auth.signInWithCode(
      'annika@example.com',
      await auth.createSignInCode('annika@example.com'),
      'fi',
    )
    await db.delete(session)
    await db.update(user).set({ deletedAt: new Date() })

    const again = browser().auth
    await expect(
      again.signInWithCode(
        'annika@example.com',
        await again.createSignInCode('annika@example.com'),
        'fi',
      ),
    ).rejects.toThrow()
    expect(await db.select().from(session)).toHaveLength(0)
  })
})

describe('Sign-in data is kept only as long as it is needed', () => {
  test('A new session has no IP address', async () => {
    const { auth } = testBrowser(db, undefined, {
      'cf-connecting-ip': '203.0.113.7',
    })
    const code = await auth.createSignInCode('anna@example.com')
    await auth.signInWithCode('anna@example.com', code, 'fi')

    const sessions = await db.select().from(session)
    expect(sessions).toHaveLength(1)
    expect(sessions.at(0)?.ipAddress ?? '').toBe('')
  })
})

describe('Confirming an email change from the current address', () => {
  const wrongOf = (code: string) => (code === '000000' ? '111111' : '000000')

  /** A signed-in browser of an account with the address; its user id. */
  async function account(email: string) {
    const { auth } = browser()
    const signedIn = await auth.signInWithCode(
      email,
      await auth.createSignInCode(email),
      'fi',
    )
    if (!signedIn.ok) {
      throw new Error('sign-in failed')
    }
    return { auth, id: signedIn.user.id }
  }

  const emailOf = async (id: string) =>
    (await db.select().from(user).where(eq(user.id, id)).get())?.email

  test('Changing the address', async () => {
    const { auth, id } = await account('annika@example.com')
    const code = await auth.createNewEmailCode(id, 'Annika.Uusi@example.com')

    expect(await auth.changeEmail('annika.uusi@example.com', code)).toEqual({
      ok: true,
    })

    expect(await emailOf(id)).toBe('annika.uusi@example.com')
    expect((await auth.getSession())?.user.email).toBe(
      'annika.uusi@example.com',
    )
  })

  test('The current code checks more than once', async () => {
    const { auth } = await account('annika@example.com')
    const code = await auth.createEmailChangeCode('Annika@example.com')

    expect(await auth.checkEmailChangeCode('annika@example.com', code)).toEqual(
      { ok: true },
    )
    expect(await auth.checkEmailChangeCode('annika@example.com', code)).toEqual(
      { ok: true },
    )
  })

  test('The session has an id', async () => {
    const { auth } = await account('annika@example.com')
    const current = await auth.getSession()
    const rows = await db.select().from(session)
    expect(rows.map((row) => row.id)).toEqual([current?.id])
  })

  test("Other codes don't confirm the change", async () => {
    const { auth } = await account('annika@example.com')
    const signIn = await auth.createSignInCode('annika@example.com')
    const deletion = await auth.createDeletionCode('annika@example.com')

    for (const code of [signIn, deletion]) {
      expect(
        await auth.checkEmailChangeCode('annika@example.com', code),
      ).toEqual({ ok: false, failure: 'code_wrong' })
    }
  })

  test('The current code does nothing else', async () => {
    const { auth } = await account('annika@example.com')
    const code = await auth.createEmailChangeCode('annika@example.com')

    expect(
      await browser().auth.signInWithCode('annika@example.com', code, 'fi'),
    ).toEqual({ ok: false, failure: 'code_wrong' })
    expect(await auth.checkDeletionCode('annika@example.com', code)).toEqual({
      ok: false,
      failure: 'code_wrong',
    })
  })

  test('A wrong or expired current code, and five tries', async () => {
    const { auth } = await account('annika@example.com')
    const code = await auth.createEmailChangeCode('annika@example.com')
    expect(
      await auth.checkEmailChangeCode('annika@example.com', wrongOf(code)),
    ).toEqual({ ok: false, failure: 'code_wrong' })
    await db
      .update(verification)
      .set({ expiresAt: new Date(Date.now() - 1000) })
    expect(await auth.checkEmailChangeCode('annika@example.com', code)).toEqual(
      { ok: false, failure: 'code_expired' },
    )

    const fresh = await auth.createEmailChangeCode('annika@example.com')
    for (let i = 0; i < 5; i++) {
      await auth.checkEmailChangeCode('annika@example.com', wrongOf(fresh))
    }
    expect(
      await auth.checkEmailChangeCode('annika@example.com', fresh),
    ).toEqual({ ok: false, failure: 'code_attempts_used' })
  })
})

describe('Confirming the new email address', () => {
  const wrongOf = (code: string) => (code === '000000' ? '111111' : '000000')

  /** A signed-in browser of an account with the address; its user id. */
  async function account(email: string) {
    const { auth } = browser()
    const signedIn = await auth.signInWithCode(
      email,
      await auth.createSignInCode(email),
      'fi',
    )
    if (!signedIn.ok) {
      throw new Error('sign-in failed')
    }
    return { auth, id: signedIn.user.id }
  }

  const emailOf = async (id: string) =>
    (await db.select().from(user).where(eq(user.id, id)).get())?.email

  test('A new code works only for its own address and account', async () => {
    const annika = await account('annika@example.com')
    const jussi = await account('jussi@example.com')
    const code = await annika.auth.createNewEmailCode(
      annika.id,
      'annika.uusi@example.com',
    )

    expect(await annika.auth.changeEmail('toinen@example.com', code)).toEqual({
      ok: false,
      failure: 'code_wrong',
    })
    expect(
      await jussi.auth.changeEmail('annika.uusi@example.com', code),
    ).toEqual({ ok: false, failure: 'code_wrong' })

    expect(await emailOf(annika.id)).toBe('annika@example.com')
    expect(await emailOf(jussi.id)).toBe('jussi@example.com')
  })

  test("The new code doesn't sign in", async () => {
    const { auth, id } = await account('annika@example.com')
    const code = await auth.createNewEmailCode(id, 'annika.uusi@example.com')

    expect(
      await browser().auth.signInWithCode(
        'annika.uusi@example.com',
        code,
        'fi',
      ),
    ).toEqual({ ok: false, failure: 'code_wrong' })
    expect(await db.select().from(user)).toHaveLength(1)
  })
  test('A wrong new code changes nothing', async () => {
    const { auth, id } = await account('annika@example.com')
    const code = await auth.createNewEmailCode(id, 'annika.uusi@example.com')

    expect(
      await auth.changeEmail('annika.uusi@example.com', wrongOf(code)),
    ).toEqual({ ok: false, failure: 'code_wrong' })
    expect(await emailOf(id)).toBe('annika@example.com')
  })

  test('An expired new code is refused', async () => {
    const { auth, id } = await account('annika@example.com')
    const code = await auth.createNewEmailCode(id, 'annika.uusi@example.com')
    await db
      .update(verification)
      .set({ expiresAt: new Date(Date.now() - 1000) })

    expect(await auth.changeEmail('annika.uusi@example.com', code)).toEqual({
      ok: false,
      failure: 'code_expired',
    })
  })

  test('newEmailCodePrefix covers the codes to new addresses only', async () => {
    const { auth, id } = await account('annika@example.com')
    await auth.createNewEmailCode(id, 'a@example.com')
    await auth.createNewEmailCode(id, 'b@example.com')
    await auth.createEmailChangeCode('annika@example.com')

    const stored = (await db.select().from(verification)).map(
      (row) => row.identifier,
    )
    const prefix = auth.newEmailCodePrefix(id)
    expect(stored.filter((i) => i.startsWith(prefix))).toHaveLength(2)
    expect(stored).toContain(auth.codeIdentifiers('annika@example.com')[2])
  })
})

describe('A new email address that already has an account', () => {
  /** A signed-in browser of an account with the address; its user id. */
  async function account(email: string) {
    const { auth } = browser()
    const signedIn = await auth.signInWithCode(
      email,
      await auth.createSignInCode(email),
      'fi',
    )
    if (!signedIn.ok) {
      throw new Error('sign-in failed')
    }
    return { auth, id: signedIn.user.id }
  }

  const emailOf = async (id: string) =>
    (await db.select().from(user).where(eq(user.id, id)).get())?.email

  test('A taken address is refused after the right code', async () => {
    const annika = await account('annika@example.com')
    const jussi = await account('jussi@example.com')
    const code = await annika.auth.createNewEmailCode(
      annika.id,
      'jussi@example.com',
    )

    expect(await annika.auth.changeEmail('jussi@example.com', code)).toEqual({
      ok: false,
      failure: 'email_in_use',
    })
    expect(await emailOf(annika.id)).toBe('annika@example.com')
    expect(await emailOf(jussi.id)).toBe('jussi@example.com')
  })

  test('The address gets an account in the meantime', async () => {
    const { auth, id } = await account('annika@example.com')
    const code = await auth.createNewEmailCode(id, 'annika.uusi@example.com')
    await account('annika.uusi@example.com')

    expect(await auth.changeEmail('annika.uusi@example.com', code)).toEqual({
      ok: false,
      failure: 'email_in_use',
    })
    expect(await emailOf(id)).toBe('annika@example.com')
  })
})
