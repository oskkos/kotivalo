import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { setTestRequest } from '#/test/tanstack-start-server'
import { emptyTables } from '#/test/users.server'
import { getRequestContext } from './context.server'
import { createDb } from './db.server'
import { createDemoAuth } from './demo-auth.server'

const addPerson = (id: string, email: string) =>
  env.DB.prepare(
    "INSERT INTO user (id, name, email, email_verified, locale, color_scheme, reminder_emails, receipt_reading, terms_version, created_at, updated_at) VALUES (?, ?, ?, 1, 'sv', 'dark', 1, 1, 3, 0, 0)",
  )
    .bind(id, id, email)
    .run()

const sessionWith = (cookie: string) =>
  createDemoAuth({
    db: createDb(env.DB),
    tag: 'a1',
    headers: () => new Headers({ cookie }),
  }).getSession()

beforeEach(async () => {
  await emptyTables('user')
  await addPerson('annika', 'annika.demoa1@example.com')
  await addPerson('oskari', 'oskari.demoa1@example.com')
})

describe('Entering the demo without an account', () => {
  test.each(['annika', 'oskari'])('the cookie makes one %s', async (role) => {
    const session = await sessionWith(`kotivalo_demo=${role}`)

    expect(session?.user).toMatchObject({ id: role, name: role })
  })

  test('An unknown role is no one', async () => {
    expect(await sessionWith('kotivalo_demo=admin')).toBeNull()
    expect(await sessionWith('other=annika')).toBeNull()
    expect(await sessionWith('')).toBeNull()
  })

  test('the language is the request’s and the appearance the cookie’s', async () => {
    const session = await sessionWith(
      'kotivalo_demo=annika; kotivalo_color_scheme=light',
    )

    expect(session?.user).toMatchObject({
      locale: 'fi',
      colorScheme: 'light',
      termsVersion: 3,
    })
  })

  test('the request context reads the cookie only in the demo', async () => {
    const request = (headers: Record<string, string>) =>
      new Request('http://localhost/', { headers })

    setTestRequest(
      request({ cookie: 'kotivalo_demo=annika', 'x-test-demo': 'a1' }),
    )
    expect((await getRequestContext().auth.getSession())?.user.id).toBe(
      'annika',
    )

    setTestRequest(request({ cookie: 'kotivalo_demo=annika' }))
    expect(await getRequestContext().auth.getSession()).toBeNull()
  })
})
