import { describe, expect, test } from 'vitest'
import { fromBase64Url } from '../../src/lib/base64url.ts'
import { importVapidKey, vapidToken } from '../../src/server/push/vapid.ts'
import { newVapidKeys } from './keys.ts'

describe('pnpm push:keys', () => {
  test('gives a pair the Worker can sign with', async () => {
    const keys = await newVapidKeys()

    expect(fromBase64Url(keys.publicKey)).toHaveLength(65)
    expect(fromBase64Url(keys.privateKey)).toHaveLength(32)
    const token = await vapidToken(
      {
        audience: 'https://fcm.googleapis.com',
        subject: 'https://kotivalo.app',
        expiresAt: 1,
      },
      await importVapidKey(keys),
    )
    expect(token.split('.')).toHaveLength(3)
  })

  test('gives a new pair each time', async () => {
    const [a, b] = await Promise.all([newVapidKeys(), newVapidKeys()])
    expect(a.privateKey).not.toBe(b.privateKey)
  })
})
