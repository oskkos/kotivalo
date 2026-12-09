// The payload of a Web Push message, encrypted for one browser (RFC 8291,
// content coding `aes128gcm` of RFC 8188), over Web Crypto: ECDH on P-256,
// HKDF and AES-GCM are native to Workers, so no Node package is needed.
import { fromBase64Url } from '#/lib/base64url'

/** What the browser's `PushSubscription` gives: its public key and auth secret. */
export interface SubscriptionKeys {
  /** The browser's P-256 public key, uncompressed, base64url. */
  p256dh: string
  /** The 16-byte authentication secret, base64url. */
  auth: string
}

/**
 * Whether the keys have the shape a browser gives: an uncompressed P-256
 * point (65 bytes, the first `0x04`) and a 16-byte secret. Keys of another
 * shape can never be encrypted for, so they are refused before storing.
 */
export function wellFormedKeys(keys: SubscriptionKeys): boolean {
  try {
    const publicKey = fromBase64Url(keys.p256dh)
    return (
      publicKey.length === 65 &&
      publicKey[0] === 0x04 &&
      fromBase64Url(keys.auth).length === 16
    )
  } catch {
    return false
  }
}

export interface EncryptOptions {
  /** The record's 16-byte salt. For tests; production draws a random one. */
  salt?: Uint8Array
  /** The application server's key pair for this message. For tests. */
  serverKeys?: CryptoKeyPair
}

/** One record holds all of the message, so the plaintext must fit in it. */
const RECORD_SIZE = 4096
const TAG_SIZE = 16
const HEADER_SIZE = 16 + 4 + 1 + 65
/** The most plaintext bytes one record holds: its size less the header's, the padding delimiter and the tag. */
export const MAX_PLAINTEXT_BYTES = RECORD_SIZE - HEADER_SIZE - 1 - TAG_SIZE

const encoder = new TextEncoder()

export const concat = (...parts: Uint8Array[]): Uint8Array<ArrayBuffer> => {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let offset = 0
  for (const part of parts) {
    out.set(part, offset)
    offset += part.length
  }
  return out
}

export async function hkdf(
  salt: Uint8Array,
  secret: ArrayBuffer | Uint8Array<ArrayBuffer>,
  info: Uint8Array,
  bytes: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, [
    'deriveBits',
  ])
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'HKDF',
      hash: 'SHA-256',
      salt: salt as BufferSource,
      info: info as BufferSource,
    },
    key,
    bytes * 8,
  )
  return new Uint8Array(bits)
}

/**
 * Encrypts `plaintext` for the browser that holds `subscription`'s private
 * key. The result is the request body to POST to the push service, with the
 * header `Content-Encoding: aes128gcm`. A message too long for one record
 * throws a `RangeError`.
 */
export async function encryptPayload(
  plaintext: Uint8Array,
  subscription: SubscriptionKeys,
  options: EncryptOptions = {},
): Promise<Uint8Array<ArrayBuffer>> {
  if (plaintext.length > MAX_PLAINTEXT_BYTES) {
    throw new RangeError('The payload does not fit in one record')
  }
  const userAgentPublic = fromBase64Url(subscription.p256dh)
  const authSecret = fromBase64Url(subscription.auth)
  const salt = options.salt ?? crypto.getRandomValues(new Uint8Array(16))
  const serverKeys =
    options.serverKeys ??
    (await crypto.subtle.generateKey(
      { name: 'ECDH', namedCurve: 'P-256' },
      true,
      ['deriveBits'],
    ))
  const serverPublic = new Uint8Array(
    await crypto.subtle.exportKey('raw', serverKeys.publicKey),
  )
  const userAgentKey = await crypto.subtle.importKey(
    'raw',
    userAgentPublic,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  )
  const sharedSecret = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: userAgentKey },
    serverKeys.privateKey,
    256,
  )

  const keyInfo = concat(
    encoder.encode('WebPush: info\0'),
    userAgentPublic,
    serverPublic,
  )
  const inputKey = await hkdf(authSecret, sharedSecret, keyInfo, 32)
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

  // The only record is the last one: its padding delimiter is 0x02.
  const record = concat(plaintext, new Uint8Array([2]))
  const aesKey = await crypto.subtle.importKey(
    'raw',
    contentKey,
    'AES-GCM',
    false,
    ['encrypt'],
  )
  const encrypted = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, record),
  )

  const header = new Uint8Array(HEADER_SIZE)
  header.set(salt, 0)
  new DataView(header.buffer).setUint32(16, RECORD_SIZE)
  header[20] = serverPublic.length
  header.set(serverPublic, 21)
  return concat(header, encrypted)
}
