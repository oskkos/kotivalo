import { describe, expect, it } from 'vitest'
import {
  colorSchemeFromCookies,
  isColorScheme,
  toColorScheme,
} from './color-scheme'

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

describe('colorSchemeFromCookies', () => {
  it('reads the appearance cookie among others', () => {
    expect(
      colorSchemeFromCookies(
        'a=1; kotivalo_color_scheme=dark; kotivalo_locale=fi',
      ),
    ).toBe('dark')
  })

  it('reads a missing or unknown cookie as system', () => {
    expect(colorSchemeFromCookies('')).toBe('system')
    expect(colorSchemeFromCookies('kotivalo_locale=fi')).toBe('system')
    expect(colorSchemeFromCookies('kotivalo_color_scheme=sepia')).toBe('system')
  })
})
