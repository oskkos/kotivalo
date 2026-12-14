import { describe, expect, test } from 'vitest'
import { guideUrl, installGuideUrl } from './guide'

describe('guideUrl', () => {
  test('Finnish is the guide root', () => {
    expect(guideUrl('fi')).toBe('https://ohje.kotivalo.app/')
  })

  test('Swedish and English have their own paths', () => {
    expect(guideUrl('sv')).toBe('https://ohje.kotivalo.app/sv/')
    expect(guideUrl('en')).toBe('https://ohje.kotivalo.app/en/')
  })
})

describe('installGuideUrl', () => {
  test('the install page is under each language', () => {
    expect(installGuideUrl('fi')).toBe(
      'https://ohje.kotivalo.app/asenna-kotivalo/',
    )
    expect(installGuideUrl('en')).toBe(
      'https://ohje.kotivalo.app/en/asenna-kotivalo/',
    )
  })
})
