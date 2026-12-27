import { describe, expect, test } from 'vitest'
import { collectFiles, uploadFiles } from './files.ts'

const receipt = { key: 'receipts/1', content_type: 'image/jpeg' }
const lease = { key: 'attachments/2', content_type: 'application/pdf' }

describe("the demo data's files", () => {
  test('are read from the local bucket by the keys in the local database', () => {
    const calls: string[] = []
    const files = collectFiles((args) => {
      calls.push(args.join(' '))
      return JSON.stringify([{ results: [receipt, lease] }])
    }, 'seed')

    expect(files).toEqual([receipt, lease])
    expect(calls.slice(1)).toEqual([
      'r2 object get kotivalo-files/receipts/1 --local -c wrangler.jsonc --file seed/receipts_1',
      'r2 object get kotivalo-files/attachments/2 --local -c wrangler.jsonc --file seed/attachments_2',
    ])
  })

  const deps = (answers: Response[]) => {
    const requests: { url: string; init?: RequestInit }[] = []
    return {
      requests,
      fetch: ((url: string, init?: RequestInit) => {
        requests.push({ url, init })
        return Promise.resolve(answers.shift())
      }) as typeof fetch,
      read: (path: string) => new Uint8Array(Buffer.from(path)),
      now: () => new Date('2026-12-23T06:00:00Z'),
      accountId: 'account',
      token: 'token',
    }
  }
  const verified = () => Response.json({ result: { id: 'token-id' } })

  test("go to the demo's bucket for the demo", async () => {
    const given = deps([verified(), new Response()])
    await uploadFiles(given, 'demo', 'seed', [receipt])

    expect(given.requests[1]?.url).toBe(
      'https://account.eu.r2.cloudflarestorage.com/kotivalo-demo-files/receipts/1',
    )
  })

  test("go to staging's bucket under the same keys, with their types", async () => {
    const given = deps([verified(), new Response(), new Response()])
    await uploadFiles(given, 'staging', 'seed', [receipt, lease])

    const [verify, first, second] = given.requests
    expect(verify.url).toBe(
      'https://api.cloudflare.com/client/v4/accounts/account/tokens/verify',
    )
    const bucket =
      'https://account.eu.r2.cloudflarestorage.com/kotivalo-staging-files'
    expect(first.url).toBe(`${bucket}/receipts/1`)
    expect(first.init).toMatchObject({
      method: 'PUT',
      headers: { 'content-type': 'image/jpeg' },
      body: new Uint8Array(Buffer.from('seed/receipts_1')),
    })
    expect(second.url).toBe(`${bucket}/attachments/2`)
    expect(second.init).toMatchObject({
      headers: { 'content-type': 'application/pdf' },
    })
  })

  test('a refused token or file stops the upload', async () => {
    const refused = deps([Response.json({ result: null }, { status: 401 })])
    await expect(
      uploadFiles(refused, 'staging', 'seed', [receipt]),
    ).rejects.toThrow('account API token')
    expect(refused.requests).toHaveLength(1)

    const denied = deps([verified(), new Response('', { status: 403 })])
    await expect(
      uploadFiles(denied, 'staging', 'seed', [receipt, lease]),
    ).rejects.toThrow('receipts/1 was not stored: 403')
    expect(denied.requests).toHaveLength(2)
  })
})
