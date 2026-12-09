// A new VAPID key pair for Web Push (RFC 8292), in the form the Worker reads
// it: the public key as the uncompressed P-256 point and the private key as
// the scalar `d`, both base64url.
import { toBase64Url } from '../../src/lib/base64url.ts'

export interface VapidKeyPair {
  publicKey: string
  privateKey: string
}

export async function newVapidKeys(): Promise<VapidKeyPair> {
  const pair = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  )
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey)
  if (jwk.d === undefined) {
    throw new Error('The private key has no scalar')
  }
  return {
    publicKey: toBase64Url(
      new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)),
    ),
    privateKey: jwk.d,
  }
}
