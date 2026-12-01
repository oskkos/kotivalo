import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test } from 'vitest'
import { userRepository } from '#/features/authentication/user.repository.server'
import { createDb } from '#/server/platform/db.server'
import { createCaptureLogger } from '#/server/platform/logger.server'
import { addTestUser, emptyTables } from '#/test/users.server'
import { acceptCurrentTerms } from './acceptance.server'
import { TERMS_VERSION } from './version'

const db = createDb(env.DB)
const now = new Date(Date.UTC(2027, 0, 15, 10, 0, 0))

const termsOf = async (id: string) =>
  env.DB.prepare(
    'SELECT terms_version, terms_accepted_at FROM user WHERE id = ?',
  )
    .bind(id)
    .first<{ terms_version: number | null; terms_accepted_at: number | null }>()

beforeEach(async () => {
  await emptyTables('user')
  await addTestUser('anna')
  await addTestUser('bertta')
})

describe('Accepting a new version of the terms', () => {
  test('stores the current version and time for that user and logs it', async () => {
    const { log, lines } = createCaptureLogger()
    await acceptCurrentTerms({
      userId: 'anna',
      users: userRepository(db),
      log,
      now: () => now,
    })

    expect(await termsOf('anna')).toEqual({
      terms_version: TERMS_VERSION,
      terms_accepted_at: now.getTime(),
    })
    expect((await termsOf('bertta'))?.terms_version).toBeNull()
    expect(lines).toEqual([
      expect.objectContaining({
        level: 'info',
        event: 'privacy.terms_accepted',
        version: TERMS_VERSION,
      }),
    ])
  })
})
