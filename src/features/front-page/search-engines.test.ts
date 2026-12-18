import { describe, expect, test } from 'vitest'
import { robotsTxt, sitemapXml } from './search-engines'

describe('The public pages for search engines', () => {
  test('The robots rules', () => {
    const lines = robotsTxt('https://kotivalo.app').split('\n')
    expect(lines).toContain('User-agent: *')
    expect(lines).toContain('Allow: /')
    expect(lines).toContain('Disallow: /api/')
    expect(lines).toContain('Sitemap: https://kotivalo.app/sitemap.xml')
  })

  test('The sitemap', () => {
    const xml = sitemapXml('https://kotivalo.app')
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
    expect([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])).toEqual([
      'https://kotivalo.app/',
      'https://kotivalo.app/privacy',
      'https://kotivalo.app/terms',
    ])
  })
})
