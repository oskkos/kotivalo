import { describe, expect, test } from 'vitest'
import { THEME_COLOR, applyThemeColor, themeColorMeta } from './theme-color'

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

describe('applyThemeColor', () => {
  // A stand-in for the page's two tags, as rendered for `system`.
  function page() {
    const metas = themeColorMeta('system').map((tag) => {
      const attributes = new Map<string, string>(Object.entries(tag))
      return {
        get content() {
          return attributes.get('content') ?? ''
        },
        set content(value: string) {
          attributes.set('content', value)
        },
        get media() {
          return attributes.get('media') ?? ''
        },
        set media(value: string) {
          attributes.set('media', value)
        },
        removeAttribute(name: string) {
          attributes.delete(name)
        },
        attributes,
      }
    })
    const doc = { querySelectorAll: () => metas } as unknown as Document
    return { metas, doc }
  }

  test('a chosen scheme gives both tags its colour, for every device', () => {
    const { metas, doc } = page()
    applyThemeColor('dark', doc)
    for (const meta of metas) {
      expect(meta.attributes.get('content')).toBe('#1A1024')
      expect(meta.attributes.has('media')).toBe(false)
    }
  })

  test('back to system gives each tag its own scheme', () => {
    const { metas, doc } = page()
    applyThemeColor('light', doc)
    applyThemeColor('system', doc)
    expect(metas.map((meta) => Object.fromEntries(meta.attributes))).toEqual(
      themeColorMeta('system'),
    )
  })
})
