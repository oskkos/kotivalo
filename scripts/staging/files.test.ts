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

  test("go to staging's bucket under the same keys, with their types", () => {
    const calls: string[] = []
    uploadFiles(
      (args) => {
        calls.push(args.join(' '))
        return ''
      },
      'seed',
      [receipt],
    )
    expect(calls).toEqual([
      'r2 object put kotivalo-staging-files/receipts/1 --remote --jurisdiction eu -c wrangler.jsonc --file seed/receipts_1 --content-type image/jpeg',
    ])
  })
})
