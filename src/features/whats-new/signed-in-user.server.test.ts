// What the signed-in pages get about the news: `getSignedInUser` and the
// server function that marks the page's entries as seen.
import { env } from 'cloudflare:workers'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { getSignedInUser } from '#/features/authentication/functions'
import { TERMS_VERSION } from '#/features/privacy/version'
import { setTestRequest } from '#/test/tanstack-start-server'
import { addTestUser, emptyTables } from '#/test/users.server'
import { ENTRIES } from './entries'
import { markWhatsNewSeen } from './functions'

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

/** Annika of a test's demo, who has seen nothing. */
function demoRequest(headers: Record<string, string>) {
  setTestRequest(new Request('http://localhost:3000/', { headers }))
}

const signedInUser = getSignedInUser as unknown as () => Promise<{
  hasNews: boolean
} | null>
const markSeen = markWhatsNewSeen as unknown as (args: {
  data: { id: string }
}) => Promise<unknown>

beforeEach(async () => {
  await emptyTables('session', 'user')
  await addTestUser('annika')
  await env.DB.prepare(
    "UPDATE user SET email = 'annika.demowhatsnew@example.com', name = 'Annika', terms_version = ?",
  )
    .bind(TERMS_VERSION)
    .run()
})

describe('The dot for what is new', () => {
  test('No dot in the demo', async () => {
    demoRequest({
      cookie: 'kotivalo_demo=annika',
      'x-test-demo': 'whatsnew',
    })

    expect(await signedInUser()).toMatchObject({ hasNews: false })
  })
})

describe('markWhatsNewSeen', () => {
  test('refuses a visitor who is not signed in', async () => {
    demoRequest({})

    await expect(markSeen({ data: { id: ENTRIES[0].id } })).rejects.toThrow(
      'Not signed in',
    )
  })
})
