import { describe, expect, test } from 'vitest'
import { parseWranglerOutput } from './wrangler.ts'

describe("Wrangler's output", () => {
  test('Output without results is refused', () => {
    expect(() => parseWranglerOutput('[]')).toThrow('no results')
  })
})
