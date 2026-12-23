// The signature of a payment provider's event (Stripe's `Stripe-Signature`
// scheme): `t=<seconds>,v1=<hex>[,v1=<hex>]`, where each `v1` is an
// HMAC-SHA256 of `<t>.<raw body>` with the endpoint's secret. Web Crypto
// only, so it runs in the Worker and in tests (openspec: plus-subscription,
// "Plus follows the paid subscription"). Only `v1` is accepted: older
// schemes are not used. Several `v1` values appear while a secret is
// rolled; any one that matches is enough.

/** How old an event's signature may be, in seconds. */
export const SIGNATURE_TOLERANCE_SECONDS = 300

const encoder = new TextEncoder()

function hexOf(bytes: ArrayBuffer): string {
  return [...new Uint8Array(bytes)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

function bytesOfHex(hex: string): Uint8Array<ArrayBuffer> | undefined {
  if (hex.length === 0 || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) {
    return undefined
  }
  const bytes = new Uint8Array(hex.length / 2)
  for (let index = 0; index < bytes.length; index++) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16)
  }
  return bytes
}

function hmacKey(secret: string, usage: 'sign' | 'verify') {
  return crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    [usage],
  )
}

/** The header value for a body, as the provider would send it. */
export async function signEvent(
  rawBody: string,
  secret: string,
  timestampSeconds: number,
): Promise<string> {
  const signature = await crypto.subtle.sign(
    'HMAC',
    await hmacKey(secret, 'sign'),
    encoder.encode(`${String(timestampSeconds)}.${rawBody}`),
  )
  return `t=${String(timestampSeconds)},v1=${hexOf(signature)}`
}

/**
 * Whether the header is a valid, recent signature of the body. Compares in
 * constant time (`subtle.verify`).
 */
export async function verifyEventSignature(options: {
  rawBody: string
  header: string | null
  secret: string
  now: Date
}): Promise<boolean> {
  const { rawBody, header, secret, now } = options
  if (!header || !secret) {
    return false
  }
  let timestamp: string | undefined
  const candidates: string[] = []
  for (const part of header.split(',')) {
    const separator = part.indexOf('=')
    if (separator < 0) {
      continue
    }
    const name = part.slice(0, separator).trim()
    const value = part.slice(separator + 1).trim()
    if (name === 't') {
      timestamp = value
    } else if (name === 'v1') {
      candidates.push(value)
    }
  }
  if (timestamp === undefined || !/^\d{1,12}$/.test(timestamp)) {
    return false
  }
  const age = Math.abs(now.getTime() / 1000 - Number(timestamp))
  if (age > SIGNATURE_TOLERANCE_SECONDS) {
    return false
  }
  const key = await hmacKey(secret, 'verify')
  const signed = encoder.encode(`${timestamp}.${rawBody}`)
  for (const candidate of candidates) {
    const bytes = bytesOfHex(candidate)
    if (bytes && (await crypto.subtle.verify('HMAC', key, bytes, signed))) {
      return true
    }
  }
  return false
}
