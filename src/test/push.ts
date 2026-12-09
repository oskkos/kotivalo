// The browser's side of Web Push, for tests: decrypts a body made by
// `encryptPayload` with the subscription's private key (RFC 8291 §3.4).
import { fromBase64Url } from '#/lib/base64url'
import { concat, hkdf } from '#/server/push/encrypt'

const encoder = new TextEncoder()

export async function decryptPayload(
  body: Uint8Array,
  userAgentKeys: CryptoKeyPair,
  authSecret: string,
): Promise<Uint8Array<ArrayBuffer>> {
  const salt = body.slice(0, 16)
  const serverPublic = body.slice(21, 21 + body[20])
  const ciphertext = body.slice(21 + body[20])
  const userAgentPublic = new Uint8Array(
    await crypto.subtle.exportKey('raw', userAgentKeys.publicKey),
  )
  const serverKey = await crypto.subtle.importKey(
    'raw',
    serverPublic,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  )
  const sharedSecret = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: serverKey },
    userAgentKeys.privateKey,
    256,
  )
  const inputKey = await hkdf(
    fromBase64Url(authSecret),
    sharedSecret,
    concat(encoder.encode('WebPush: info\0'), userAgentPublic, serverPublic),
    32,
  )
  const contentKey = await hkdf(
    salt,
    inputKey,
    encoder.encode('Content-Encoding: aes128gcm\0'),
    16,
  )
  const nonce = await hkdf(
    salt,
    inputKey,
    encoder.encode('Content-Encoding: nonce\0'),
    12,
  )
  const aesKey = await crypto.subtle.importKey(
    'raw',
    contentKey,
    'AES-GCM',
    false,
    ['decrypt'],
  )
  const record = new Uint8Array(
    await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: nonce },
      aesKey,
      ciphertext,
    ),
  )
  return record.slice(0, record.lastIndexOf(2))
}

/** A browser's subscription keys and the private key behind them. */
export async function browserKeys() {
  const pair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits'],
  )
  const { toBase64Url } = await import('#/lib/base64url')
  const auth = toBase64Url(crypto.getRandomValues(new Uint8Array(16)))
  const p256dh = toBase64Url(
    new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)),
  )
  return { pair, subscription: { p256dh, auth } }
}
