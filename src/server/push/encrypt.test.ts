import { describe, expect, test } from 'vitest'
import { fromBase64Url, toBase64Url } from '#/lib/base64url'
import { browserKeys, decryptPayload } from '#/test/push'
import { MAX_PLAINTEXT_BYTES, encryptPayload } from './encrypt'

// RFC 8291 §5, the example message. The expected body was also reproduced
// with Python's `cryptography` (ECDH, HKDF, AES-GCM), an implementation apart
// from this one.
const RFC = {
  plaintext: 'When I grow up, I want to be a watermelon',
  serverPrivate: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw',
  serverPublic:
    'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8',
  userAgentPublic:
    'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
  auth: 'BTBZMqHH6r4Tts7J_aSIgg', // gitleaks:allow (RFC 8291 example key)
  salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  body: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
}

async function rfcServerKeys(): Promise<CryptoKeyPair> {
  const point = fromBase64Url(RFC.serverPublic)
  const jwk = (d?: string): JsonWebKey => ({
    kty: 'EC',
    crv: 'P-256',
    x: toBase64Url(point.slice(1, 33)),
    y: toBase64Url(point.slice(33, 65)),
    ...(d === undefined ? {} : { d }),
  })
  return {
    publicKey: await crypto.subtle.importKey(
      'jwk',
      jwk(),
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      [],
    ),
    privateKey: await crypto.subtle.importKey(
      'jwk',
      jwk(RFC.serverPrivate),
      { name: 'ECDH', namedCurve: 'P-256' },
      false,
      ['deriveBits'],
    ),
  }
}

describe('encryptPayload', () => {
  test('gives the body of RFC 8291’s example byte for byte', async () => {
    const body = await encryptPayload(
      new TextEncoder().encode(RFC.plaintext),
      { p256dh: RFC.userAgentPublic, auth: RFC.auth },
      { salt: fromBase64Url(RFC.salt), serverKeys: await rfcServerKeys() },
    )

    expect(toBase64Url(body)).toBe(RFC.body)
  })

  test('the browser decrypts what it is sent', async () => {
    const { pair, subscription } = await browserKeys()
    const text = JSON.stringify({
      title: 'Vuokra myöhässä',
      body: 'Kuusikuja 3',
    })

    const body = await encryptPayload(
      new TextEncoder().encode(text),
      subscription,
    )
    const plain = await decryptPayload(body, pair, subscription.auth)

    expect(new TextDecoder().decode(plain)).toBe(text)
  })

  test('the header names the record size and the server key', async () => {
    const { subscription } = await browserKeys()

    const body = await encryptPayload(new Uint8Array([1, 2, 3]), subscription)

    expect(new DataView(body.buffer).getUint32(16)).toBe(4096)
    expect(body[20]).toBe(65)
    expect(body[21]).toBe(4)
    expect(body.length).toBe(16 + 4 + 1 + 65 + 3 + 1 + 16)
  })

  test('two messages never share a salt or a server key', async () => {
    const { subscription } = await browserKeys()
    const plain = new Uint8Array([1])

    const a = await encryptPayload(plain, subscription)
    const b = await encryptPayload(plain, subscription)

    expect(toBase64Url(a.slice(0, 16))).not.toBe(toBase64Url(b.slice(0, 16)))
    expect(toBase64Url(a.slice(21, 86))).not.toBe(toBase64Url(b.slice(21, 86)))
  })

  test('the longest payload that fits is accepted and one more is refused', async () => {
    const { pair, subscription } = await browserKeys()

    const body = await encryptPayload(
      new Uint8Array(MAX_PLAINTEXT_BYTES).fill(65),
      subscription,
    )

    expect(body.length).toBe(4096)
    expect((await decryptPayload(body, pair, subscription.auth)).length).toBe(
      MAX_PLAINTEXT_BYTES,
    )
    await expect(
      encryptPayload(new Uint8Array(MAX_PLAINTEXT_BYTES + 1), subscription),
    ).rejects.toThrow(RangeError)
  })
})
