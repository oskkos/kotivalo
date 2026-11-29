import { describe, expect, test } from 'vitest'
import { guideUrl } from './guide'

describe('guideUrl', () => {
  test('Finnish is the guide root', () => {
    expect(guideUrl('fi')).toBe('https://ohje.kotivalo.app/')
  })

  test('Swedish and English have their own paths', () => {
    expect(guideUrl('sv')).toBe('https://ohje.kotivalo.app/sv/')
    expect(guideUrl('en')).toBe('https://ohje.kotivalo.app/en/')
  })
})
