import { describe, expect, test } from 'vitest'
import { THEME_COLOR, themeColorMeta } from './theme-color'

describe('themeColorMeta', () => {
  test('gives both colours while the appearance follows the device', () => {
    expect(themeColorMeta('system')).toEqual([
      {
        name: 'theme-color',
        content: '#FFF7EA',
        media: '(prefers-color-scheme: light)',
      },
      {
        name: 'theme-color',
        content: '#1A1024',
        media: '(prefers-color-scheme: dark)',
      },
    ])
  })

  test('gives the chosen scheme alone', () => {
    expect(themeColorMeta('dark')).toEqual([
      { name: 'theme-color', content: THEME_COLOR.dark },
    ])
    expect(themeColorMeta('light')).toEqual([
      { name: 'theme-color', content: THEME_COLOR.light },
    ])
  })
})
