import { describe, expect, it } from 'vitest'
import { isColorScheme, toColorScheme } from './color-scheme'

describe('toColorScheme', () => {
  it.each(['system', 'light', 'dark'])('keeps %s', (scheme) => {
    expect(toColorScheme(scheme)).toBe(scheme)
  })

  it.each(['sepia', '', 'DARK', null, undefined, 3])(
    'reads %j as system',
    (value) => {
      expect(toColorScheme(value)).toBe('system')
    },
  )
})

describe('isColorScheme', () => {
  it('accepts only the three appearances', () => {
    expect(isColorScheme('dark')).toBe(true)
    expect(isColorScheme('sepia')).toBe(false)
  })
})
