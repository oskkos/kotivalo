import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { userRepository } from '#/features/authentication/user.repository.server'
import { COLOR_SCHEME_COOKIE, type ColorScheme } from '#/lib/color-scheme'
import { createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { addTestUser, emptyTables } from '#/test/users.server'
import { setTestRequest, testCookies } from '#/test/tanstack-start-server'
import { setColorScheme } from './account.server'
import {
  readColorSchemeCookie,
  setColorSchemeCookie,
  syncColorSchemeCookie,
} from './color-scheme-cookie.server'
import { colorSchemeInput } from './schemas'

const users = userRepository(createDb(env.DB))
const now = new Date(Date.UTC(2026, 10, 30, 12, 0, 0))

function depsFor(userId: string, currentColorScheme: ColorScheme) {
  const { log, lines } = createCaptureLogger()
  return {
    deps: {
      userId,
      currentLocale: 'fi' as const,
      currentColorScheme,
      users,
      log,
      now: () => now,
    },
    lines,
  }
}

const schemeOf = async (id: string) =>
  (
    await env.DB.prepare('SELECT color_scheme FROM user WHERE id = ?')
      .bind(id)
      .first<{ color_scheme: string }>()
  )?.color_scheme

/** A request that carries the appearance cookie, or none. */
function requestWithCookie(value?: string) {
  setTestRequest(
    new Request('https://kotivalo.example/', {
      headers:
        value === undefined
          ? {}
          : { cookie: `${COLOR_SCHEME_COOKIE}=${value}` },
    }),
  )
}

beforeEach(async () => {
  await emptyTables('user')
  await addTestUser('anna')
  await addTestUser('bertta')
  requestWithCookie()
})

describe('Choosing the appearance', () => {
  test('Choosing dark on a light device', async () => {
    const { deps } = depsFor('anna', 'system')

    expect(await setColorScheme(deps, 'dark')).toEqual({
      ok: true,
      changed: true,
    })
    setColorSchemeCookie('dark')

    expect(await schemeOf('anna')).toBe('dark')
    expect(await schemeOf('bertta')).toBe('system')
    expect(testCookies().get(COLOR_SCHEME_COOKIE)).toBe('dark')
  })

  test("Back to the device's choice", async () => {
    await users.setColorScheme('anna', 'dark', now)

    await setColorScheme(depsFor('anna', 'dark').deps, 'system')

    expect(await schemeOf('anna')).toBe('system')
  })

  test('Only the three appearances are stored', async () => {
    // The server function validates with this schema before anything runs.
    expect(colorSchemeInput.safeParse({ colorScheme: 'sepia' }).success).toBe(
      false,
    )
    for (const scheme of ['system', 'light', 'dark']) {
      expect(colorSchemeInput.safeParse({ colorScheme: scheme }).success).toBe(
        true,
      )
    }
    // Nothing was stored or set.
    expect(await schemeOf('anna')).toBe('system')
    expect(testCookies().size).toBe(0)
  })

  test('A change of appearance is logged', async () => {
    const { deps, lines } = depsFor('anna', 'system')

    await setColorScheme(deps, 'dark')

    expect(lines).toEqual([
      expect.objectContaining({
        level: 'info',
        event: 'account.color_scheme_changed',
      }),
    ])
    // No personal data on the line; the user id comes from the request.
    expect(JSON.stringify(lines)).not.toContain('example.com')
  })

  test('the current appearance changes nothing and logs nothing', async () => {
    const { deps, lines } = depsFor('anna', 'system')

    expect(await setColorScheme(deps, 'system')).toEqual({
      ok: true,
      changed: false,
    })
    expect(lines).toEqual([])
  })
})

describe('The appearance cookie follows the account', () => {
  test('is set from the account when it is missing', () => {
    requestWithCookie()
    expect(syncColorSchemeCookie('dark')).toBe(true)
    expect(testCookies().get(COLOR_SCHEME_COOKIE)).toBe('dark')
  })

  test('is put back after a drift', () => {
    requestWithCookie('light')
    expect(syncColorSchemeCookie('dark')).toBe(true)
    expect(testCookies().get(COLOR_SCHEME_COOKIE)).toBe('dark')
  })

  test('is left alone when it is in step', () => {
    requestWithCookie('dark')
    expect(syncColorSchemeCookie('dark')).toBe(false)
    expect(testCookies().size).toBe(0)
  })

  test('a cookie that is not an appearance reads as missing', () => {
    requestWithCookie('sepia')
    expect(readColorSchemeCookie()).toBeUndefined()
    expect(syncColorSchemeCookie('system')).toBe(true)
  })
})
