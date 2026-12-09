import { describe, expect, test } from 'vitest'
import { fromBase64Url, toBase64Url } from './base64url'

describe('base64url', () => {
  test('encodes without padding and with the url alphabet', () => {
    expect(toBase64Url(new Uint8Array([251, 255, 254]))).toBe('-__-')
    expect(toBase64Url(new Uint8Array([1]))).toBe('AQ')
  })

  test('decodes what it encodes, whatever the length', () => {
    for (let length = 0; length < 70; length += 1) {
      const bytes = Uint8Array.from({ length }, (_, i) => (i * 37 + 11) % 256)
      expect([...fromBase64Url(toBase64Url(bytes))]).toEqual([...bytes])
    }
  })

  test('refuses text outside the alphabet', () => {
    expect(() => fromBase64Url('a+b/')).toThrow(TypeError)
    expect(() => fromBase64Url('abc=')).toThrow(TypeError)
    expect(() => fromBase64Url('A')).toThrow(TypeError)
  })
})
