import { createHash } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import { signS3 } from './s3.ts'

const credentials = { accountId: 'account', keyId: 'token-id', token: 'token' }
const now = new Date('2026-12-23T06:00:00Z')

describe('a signed request to an R2 bucket', () => {
  test('covers the body of an object that is stored', () => {
    const body = new Uint8Array(Buffer.from('a receipt'))
    const { url, headers } = signS3(
      credentials,
      { method: 'PUT', bucket: 'files', key: 'receipts/a b', body },
      now,
    )
    expect(url).toBe(
      'https://account.eu.r2.cloudflarestorage.com/files/receipts/a%20b',
    )
    expect(headers['x-amz-content-sha256']).toBe(
      createHash('sha256').update('a receipt').digest('hex'),
    )
    expect(headers['x-amz-date']).toBe('20261223T060000Z')
    expect(headers.authorization).toContain(
      'Credential=token-id/20261223/auto/s3/aws4_request, SignedHeaders=host;x-amz-content-sha256;x-amz-date, Signature=',
    )
  })

  test('is signed anew for another method, key or body', () => {
    const sign = (request: Partial<Parameters<typeof signS3>[1]>) =>
      signS3(
        credentials,
        { method: 'PUT', bucket: 'files', key: 'a', ...request },
        now,
      ).headers.authorization
    const signatures = [
      sign({}),
      sign({ method: 'GET' }),
      sign({ key: 'b' }),
      sign({ body: new Uint8Array([1]) }),
    ]
    expect(new Set(signatures).size).toBe(4)
  })
})
