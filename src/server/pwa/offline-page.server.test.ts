import { describe, expect, test } from 'vitest'
import { offlinePage } from './offline-page.server'

describe('offlinePage', () => {
  const html = offlinePage()

  test('carries the text in every language', () => {
    expect(html).toContain('Ei verkkoyhteyttä')
    expect(html).toContain('Ingen nätverksanslutning')
    expect(html).toContain('No connection')
  })

  test('shows Finnish until the script picks a language', () => {
    expect(html).toContain('<section lang="fi" data-locale="fi">')
    expect(html).toContain('<section lang="sv" data-locale="sv" hidden>')
    expect(html).toContain('<section lang="en" data-locale="en" hidden>')
  })

  test('picks the language from the language cookie', () => {
    expect(html).toContain('"kotivalo_locale="')
    expect(html).not.toContain('navigator.language')
  })

  test('is light by default and has a dark block for the device and the account', () => {
    expect(html).toContain(':root{--bg:#FFF7EA;--fg:#2B1B3D')
    expect(html).toContain(
      ":root[data-color-scheme='dark']{--bg:#1A1024;--fg:#FFF7EA",
    )
    expect(html).toContain(
      '@media (prefers-color-scheme: dark){:root:not([data-color-scheme]){--bg:#1A1024',
    )
  })

  test('picks the appearance from its cookie and gives theme-color for both schemes', () => {
    expect(html).toContain('"kotivalo_color_scheme="')
    expect(html).toContain(
      '<meta name="theme-color" content="#FFF7EA" media="(prefers-color-scheme: light)">',
    )
    expect(html).toContain(
      '<meta name="theme-color" content="#1A1024" media="(prefers-color-scheme: dark)">',
    )
  })

  test('is not indexed by search engines', () => {
    expect(html).toContain('<meta name="robots" content="noindex">')
  })

  test('loads nothing from elsewhere', () => {
    expect(html).not.toMatch(/<(link|img)\b|\bsrc=/)
  })
})
