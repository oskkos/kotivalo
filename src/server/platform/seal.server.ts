// The Seal over Web Crypto: `base64url(value) + "." + base64url(HMAC)`. The
// key of each purpose is derived from the app's secret with HKDF-SHA-256 and
// the info `kotivalo:seal:<purpose>`, so it is not the key that signs
// sessions, and a text sealed for one purpose doesn't open for another.
import { fromBase64Url, toBase64Url } from '#/lib/base64url'
import type { Seal } from '#/server/seal/seal'

const encoder = new TextEncoder()
const decoder = new TextDecoder('utf-8', { fatal: true })

async function signingKey(secret: string, purpose: string): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    'HKDF',
    false,
    ['deriveKey'],
  )
  return crypto.subtle.deriveKey(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: new Uint8Array(),
      info: encoder.encode(`kotivalo:seal:${purpose}`),
    },
    material,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  )
}

export function createSeal(secret: string): Seal {
  return {
    async seal(purpose, value) {
      const body = encoder.encode(value)
      const key = await signingKey(secret, purpose)
      const signature = await crypto.subtle.sign('HMAC', key, body)
      return `${toBase64Url(body)}.${toBase64Url(new Uint8Array(signature))}`
    },

    async open(purpose, text) {
      const parts = text.split('.')
      if (parts.length !== 2) {
        return undefined
      }
      try {
        const body = fromBase64Url(parts[0])
        const signature = fromBase64Url(parts[1])
        const key = await signingKey(secret, purpose)
        // verify() compares in constant time.
        if (!(await crypto.subtle.verify('HMAC', key, signature, body))) {
          return undefined
        }
        return decoder.decode(body)
      } catch {
        return undefined
      }
    },
  }
}
