import { env, withEnv } from 'cloudflare:workers'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { createDb } from '#/server/platform/db.server'
import { setTestRequest } from '#/test/tanstack-start-server'
import { addTestUser, emptyTables } from '#/test/users.server'
import { documentRepository } from './document.repository.server'
import { getDocument, getDocuments, getNewDocument } from './functions'

// Outside a build a server function has no server to call: run its handler.
vi.mock('@tanstack/react-start', () => {
  const builder = {
    validator: () => builder,
    handler: (run: unknown) => run,
  }
  return { createServerFn: () => builder }
})

/** The demo's deployment: `env.demo`'s settings, and no secrets. */
const demoEnv = {
  ...env,
  APP_ENVIRONMENT: 'demo',
  EMAIL_TRANSPORT: 'off',
  PUSH_TRANSPORT: 'off',
  VAPID_PUBLIC_KEY: '',
  PAYMENTS: 'off',
  AI_PROVIDER: 'stored',
  BETTER_AUTH_SECRET: undefined,
  VAPID_PRIVATE_KEY: undefined,
}

const inDemo = <T>(read: () => Promise<T>) =>
  withEnv(demoEnv, read) as Promise<T>

const now = new Date(Date.UTC(2026, 11, 28, 10, 0, 0))

beforeEach(async () => {
  await emptyTables(
    'property_documents',
    'ownership_periods',
    'property_access',
    'properties',
    'user',
  )
  await addTestUser('annika.demo')
  setTestRequest(
    new Request('http://localhost/', {
      headers: { cookie: 'kotivalo_demo=annika' },
    }),
  )
})

describe('The demo shares nothing with production', () => {
  test('the documents pages open without a secret', async () => {
    const db = createDb(env.DB)
    const { id: propertyId } = await propertyRepository(db).create(
      'annika.demo',
      {
        streetAddress: 'Koivukatu 8 A 14',
        postcode: '33100',
        city: 'Tampere',
        roomCount: 2,
        floorArea: 520,
      },
      now,
      '2025-03-01',
    )
    const documentId = await documentRepository(db).add(
      'annika.demo',
      propertyId,
      {
        kind: 'housing_company',
        category: 'charges',
        name: 'Vastikelasku',
        date: '2026-12-01',
        tenancyId: null,
      },
      {
        key: 'attachments/demo',
        contentType: 'application/pdf',
        size: 1000,
        filename: 'vastikelasku.pdf',
      },
      now,
    )
    if (documentId === null) {
      throw new Error('The document was not added')
    }

    expect(
      await inDemo(() => getDocuments({ data: { propertyId } })),
    ).toMatchObject({ ok: true, documents: [{ id: documentId }] })
    expect(
      await inDemo(() => getDocument({ data: { propertyId, documentId } })),
    ).toMatchObject({ ok: true })
    expect(
      await inDemo(() => getNewDocument({ data: { propertyId } })),
    ).toMatchObject({ ok: true })
  })
})
