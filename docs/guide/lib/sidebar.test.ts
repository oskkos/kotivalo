import { readdirSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { SIDEBAR } from './sidebar.ts'

const pages = readdirSync(new URL('../src/content/docs', import.meta.url))
  .filter((name) => name.endsWith('.mdx'))
  .map((name) => name.replace(/\.mdx$/, ''))
  .sort()

describe('The guide sidebar', () => {
  test('lists every page once, and no page that does not exist', () => {
    const listed = SIDEBAR.flatMap((group) => group.items)
    expect([...listed].sort()).toEqual(pages)
    expect(new Set(listed).size).toBe(listed.length)
  })
})
