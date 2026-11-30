// @vitest-environment jsdom
// A real <head>: applyThemeColor adds and removes tags.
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
  // The page's head as the shell rendered it for `rendered`.
  function page(rendered: 'system' | 'light' | 'dark') {
    document.head.innerHTML = themeColorMeta(rendered)
      .map(
        (tag) =>
          `<meta name="theme-color" content="${tag.content}"` +
          (tag.media === undefined ? '' : ` media="${tag.media}"`) +
          '>',
      )
      .join('')
    return document
  }

  const tags = () =>
    [...document.head.querySelectorAll('meta[name="theme-color"]')].map(
      (meta) => ({
        content: meta.getAttribute('content'),
        media: meta.getAttribute('media'),
      }),
    )

  const bothSchemes = [
    { content: '#FFF7EA', media: '(prefers-color-scheme: light)' },
    { content: '#1A1024', media: '(prefers-color-scheme: dark)' },
  ]

  test('a chosen scheme gives both tags its colour, for every device', () => {
    applyThemeColor('dark', page('system'))
    expect(tags()).toEqual([
      { content: '#1A1024', media: null },
      { content: '#1A1024', media: null },
    ])
  })

  test('back to system gives each tag its own scheme', () => {
    const doc = page('system')
    applyThemeColor('light', doc)
    applyThemeColor('system', doc)
    expect(tags()).toEqual(bothSchemes)
  })

  test('system on a page rendered with a chosen scheme adds the other tag', () => {
    applyThemeColor('system', page('dark'))
    expect(tags()).toEqual(bothSchemes)
  })

  test('a chosen scheme again removes the added tag only', () => {
    const doc = page('dark')
    const rendered = doc.querySelector('meta[name="theme-color"]')
    applyThemeColor('system', doc)
    applyThemeColor('light', doc)
    expect(tags()).toEqual([{ content: '#FFF7EA', media: null }])
    expect(doc.querySelector('meta[name="theme-color"]')).toBe(rendered)
  })
})
