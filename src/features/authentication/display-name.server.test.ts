import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { addTestUser, emptyTables } from '#/test/users.server'
import { TERMS_VERSION } from '#/features/privacy/version'
import { setDisplayName } from './display-name.server'
import { displayNameInput } from './schemas'
import { userRepository } from './user.repository.server'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2026, 10, 20, 12, 0, 0))

function depsFor(userId: string) {
  const { log, lines } = createCaptureLogger()
  return {
    deps: { userId, users: userRepository(db), log, now: () => now },
    lines,
  }
}

const nameOf = async (id: string) =>
  env.DB.prepare('SELECT name, updated_at FROM user WHERE id = ?')
    .bind(id)
    .first<{ name: string; updated_at: number }>()

beforeEach(async () => {
  await emptyTables('user')
  await addTestUser('anna')
  await addTestUser('bertta')
})

describe('Display name', () => {
  test('stores the name on the signed-in user only', async () => {
    await setDisplayName(depsFor('anna').deps, 'Annika')

    expect(await nameOf('anna')).toEqual({
      name: 'Annika',
      updated_at: now.getTime(),
    })
    expect((await nameOf('bertta'))?.name).toBe('')
  })

  test('logs that the name was set, without the name', async () => {
    const { deps, lines } = depsFor('anna')
    await setDisplayName(deps, 'Annika')

    expect(lines).toEqual([
      expect.objectContaining({
        level: 'info',
        event: 'authentication.name_set',
      }),
      expect.objectContaining({ event: 'privacy.terms_accepted' }),
    ])
    expect(JSON.stringify(lines)).not.toContain('Annika')
  })
})

const termsOf = async (id: string) =>
  env.DB.prepare(
    'SELECT terms_version, terms_accepted_at FROM user WHERE id = ?',
  )
    .bind(id)
    .first<{ terms_version: number | null; terms_accepted_at: number | null }>()

describe('Accepting the terms', () => {
  test('Saving the name accepts the terms', async () => {
    const { deps, lines } = depsFor('anna')
    await setDisplayName(deps, 'Annika')

    expect(await termsOf('anna')).toEqual({
      terms_version: TERMS_VERSION,
      terms_accepted_at: now.getTime(),
    })
    expect(lines).toContainEqual(
      expect.objectContaining({
        event: 'privacy.terms_accepted',
        version: TERMS_VERSION,
      }),
    )
  })

  test('Changing the name accepts nothing', async () => {
    await setDisplayName(depsFor('anna').deps, 'Annika')
    // An account from before the terms existed.
    await env.DB.prepare(
      'UPDATE user SET terms_version = NULL, terms_accepted_at = NULL WHERE id = ?',
    )
      .bind('anna')
      .run()
    const { log, lines } = createCaptureLogger()
    const later = new Date(now.getTime() + 60_000)

    await setDisplayName(
      { userId: 'anna', users: userRepository(db), log, now: () => later },
      'Anni',
    )

    expect((await nameOf('anna'))?.name).toBe('Anni')
    expect(await termsOf('anna')).toEqual({
      terms_version: null,
      terms_accepted_at: null,
    })
    expect(lines.map((line) => line.event)).toEqual(['authentication.name_set'])
  })

  test('Changing the name keeps the acceptance time', async () => {
    await setDisplayName(depsFor('anna').deps, 'Annika')
    const later = new Date(now.getTime() + 60_000)

    await setDisplayName({ ...depsFor('anna').deps, now: () => later }, 'Anni')

    expect(await termsOf('anna')).toEqual({
      terms_version: TERMS_VERSION,
      terms_accepted_at: now.getTime(),
    })
  })

  test('A refused name accepts nothing', async () => {
    // The schema refuses the name before anything is written.
    expect(
      displayNameInput.safeParse({ name: 'anna@example.com' }).success,
    ).toBe(false)

    expect(await termsOf('anna')).toEqual({
      terms_version: null,
      terms_accepted_at: null,
    })
  })
})
