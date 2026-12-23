// Requests to R2's S3 API, signed with SigV4. A token limited to one bucket
// works there only: Cloudflare's REST API, which Wrangler uses for objects,
// wants the account's R2 permission. The S3 credentials come from the same
// token: its id is the access key, the SHA-256 of its value the secret.
// Used by the monitor (scripts/monitor/) and staging (scripts/staging/).
import { createHash, createHmac } from 'node:crypto'

export interface S3Credentials {
  accountId: string
  /** The token's id, from `/accounts/<id>/tokens/verify`. */
  keyId: string
  token: string
}

export interface S3Request {
  method: 'GET' | 'PUT'
  bucket: string
  /** The object's key; none for the bucket itself. */
  key?: string
  params?: Record<string, string>
  body?: Uint8Array<ArrayBuffer>
}

const sha256 = (data: string | Uint8Array) =>
  createHash('sha256').update(data).digest('hex')
const hmac = (key: string | Buffer, text: string) =>
  createHmac('sha256', key).update(text).digest()
/** RFC 3986, as SigV4 wants a path's segments and a query encoded. */
const encode = (text: string) =>
  encodeURIComponent(text).replace(
    /[!'()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  )

/** The address and the headers of a request to an EU bucket. */
export function signS3(
  { accountId, keyId, token }: S3Credentials,
  { method, bucket, key: objectKey, params = {}, body }: S3Request,
  now: Date,
): { url: string; headers: Record<string, string> } {
  const host = `${accountId}.eu.r2.cloudflarestorage.com`
  const path = [
    bucket,
    ...(objectKey === undefined ? [] : objectKey.split('/')),
  ]
    .map((segment) => `/${encode(segment)}`)
    .join('')
  const query = Object.keys(params)
    .sort()
    .map((name) => `${encode(name)}=${encode(params[name])}`)
    .join('&')
  const time = now.toISOString().replace(/[-:]|\.\d{3}/g, '')
  const day = time.slice(0, 8)
  const payload = sha256(body ?? '')
  const signed = 'host;x-amz-content-sha256;x-amz-date'
  const request = [
    method,
    path,
    query,
    `host:${host}\nx-amz-content-sha256:${payload}\nx-amz-date:${time}\n`,
    signed,
    payload,
  ].join('\n')
  const scope = `${day}/auto/s3/aws4_request`
  const toSign = ['AWS4-HMAC-SHA256', time, scope, sha256(request)].join('\n')
  let key = hmac(`AWS4${sha256(token)}`, day)
  for (const part of ['auto', 's3', 'aws4_request']) {
    key = hmac(key, part)
  }
  const signature = createHmac('sha256', key).update(toSign).digest('hex')
  return {
    url: `https://${host}${path}${query === '' ? '' : `?${query}`}`,
    headers: {
      'x-amz-date': time,
      'x-amz-content-sha256': payload,
      authorization: `AWS4-HMAC-SHA256 Credential=${keyId}/${scope}, SignedHeaders=${signed}, Signature=${signature}`,
    },
  }
}
