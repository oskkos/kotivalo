import { describe, expect, test } from 'vitest'
import { FREE_STORAGE_BYTES, PLUS_STORAGE_BYTES, storageLimit } from './quota'

describe('the storage quota', () => {
  test('is 100 MB on the free tier and 5 GB with Plus', () => {
    expect(FREE_STORAGE_BYTES).toBe(104_857_600)
    expect(PLUS_STORAGE_BYTES).toBe(5_368_709_120)
    expect(storageLimit(false)).toBe(FREE_STORAGE_BYTES)
    expect(storageLimit(true)).toBe(PLUS_STORAGE_BYTES)
  })
})
