// The application server's identity to a push service (VAPID, RFC 8292): a
// short-lived ES256 JWT that names the push service as audience and the app
// as subject, sent with the public key. Web Crypto's ECDSA signature is the
// raw `r ‖ s` that JWS wants, so no DER conversion.
import { fromBase64Url, toBase64Url } from '#/lib/base64url'

/** The key pair as the environment holds it, both base64url. */
export interface VapidKeys {
  /** The uncompressed P-256 point, 65 bytes. */
  publicKey: string
  /** The private scalar `d`, 32 bytes. */
  privateKey: string
}

export interface VapidClaims {
  /** The push service's origin, e.g. `https://fcm.googleapis.com`. */
  audience: string
  /** Who sends: the app's URL, so no email address is needed. */
  subject: string
  /** Seconds since the epoch; at most 24 hours ahead. */
  expiresAt: number
}

/** How long a token lives; the limit is 24 hours. */
export const VAPID_TOKEN_SECONDS = 12 * 60 * 60

const encoder = new TextEncoder()
const part = (value: unknown) =>
  toBase64Url(encoder.encode(JSON.stringify(value)))

/** Imports the private key as a signing key. Throws for a malformed key. */
export async function importVapidKey(keys: VapidKeys): Promise<CryptoKey> {
  const point = fromBase64Url(keys.publicKey)
  if (point.length !== 65 || point[0] !== 4) {
    throw new TypeError(
      'The VAPID public key is not an uncompressed P-256 point',
    )
  }
  return crypto.subtle.importKey(
    'jwk',
    {
      kty: 'EC',
      crv: 'P-256',
      x: toBase64Url(point.slice(1, 33)),
      y: toBase64Url(point.slice(33, 65)),
      d: keys.privateKey,
    },
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  )
}

/** A signed JWT for one push service. */
export async function vapidToken(
  claims: VapidClaims,
  key: CryptoKey,
): Promise<string> {
  const signingInput = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({
    aud: claims.audience,
    exp: claims.expiresAt,
    sub: claims.subject,
  })}`
  const signature = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    encoder.encode(signingInput),
  )
  return `${signingInput}.${toBase64Url(new Uint8Array(signature))}`
}

/** The `Authorization` header value of RFC 8292 §3. */
export const vapidAuthorization = (token: string, publicKey: string) =>
  `vapid t=${token}, k=${publicKey}`
