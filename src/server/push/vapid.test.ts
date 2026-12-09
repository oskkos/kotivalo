import { describe, expect, test } from 'vitest'
import { fromBase64Url, toBase64Url } from '#/lib/base64url'
import {
  type VapidKeys,
  importVapidKey,
  vapidAuthorization,
  vapidToken,
} from './vapid'

async function newKeys(): Promise<VapidKeys> {
  const pair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  )
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey)
  const publicKey = new Uint8Array(
    await crypto.subtle.exportKey('raw', pair.publicKey),
  )
  return { publicKey: toBase64Url(publicKey), privateKey: jwk.d ?? '' }
}

const claims = {
  audience: 'https://fcm.googleapis.com',
  subject: 'https://kotivalo.app',
  expiresAt: 1_800_000_000,
}

describe('the VAPID token', () => {
  test('carries the algorithm and the claims', async () => {
    const keys = await newKeys()

    const token = await vapidToken(claims, await importVapidKey(keys))
    const [header, payload] = token
      .split('.')
      .slice(0, 2)
      .map(
        (p) =>
          JSON.parse(new TextDecoder().decode(fromBase64Url(p))) as unknown,
      )

    expect(header).toEqual({ typ: 'JWT', alg: 'ES256' })
    expect(payload).toEqual({
      aud: 'https://fcm.googleapis.com',
      exp: 1_800_000_000,
      sub: 'https://kotivalo.app',
    })
  })

  test('verifies with the public key', async () => {
    const keys = await newKeys()
    const token = await vapidToken(claims, await importVapidKey(keys))
    const [header, payload, signature] = token.split('.')
    const publicKey = await crypto.subtle.importKey(
      'raw',
      fromBase64Url(keys.publicKey),
      { name: 'ECDSA', namedCurve: 'P-256' },
      false,
      ['verify'],
    )

    const verify = (input: string) =>
      crypto.subtle.verify(
        { name: 'ECDSA', hash: 'SHA-256' },
        publicKey,
        fromBase64Url(signature),
        new TextEncoder().encode(input),
      )

    expect(fromBase64Url(signature)).toHaveLength(64)
    expect(await verify(`${header}.${payload}`)).toBe(true)
    expect(await verify(`${header}.${payload}x`)).toBe(false)
  })

  test('refuses a public key that is not an uncompressed point', async () => {
    const keys = await newKeys()

    await expect(
      importVapidKey({ ...keys, publicKey: toBase64Url(new Uint8Array(33)) }),
    ).rejects.toThrow(TypeError)
  })

  test('the header names the token and the public key', () => {
    expect(vapidAuthorization('a.b.c', 'KEY')).toBe('vapid t=a.b.c, k=KEY')
  })
})
