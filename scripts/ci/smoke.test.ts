import { describe, expect, test } from 'vitest'
import { smokeTest, verdict } from './smoke.ts'

const NEW = 'new-commit'
const OLD = 'old-commit'

function answer(status: number, commit?: string): Response {
  return new Response('page', {
    status,
    headers: commit ? { 'x-app-commit': commit } : {},
  })
}

describe('Smoke test verdict', () => {
  const ok = { path: '/', status: 200, commit: NEW }

  test('ok when every page answers from the new version', () => {
    expect(verdict([ok, ok], NEW)).toBe('ok')
  })

  test.each([
    ['an error from the new version', { status: 500, commit: NEW }],
    ['a page missing from the new version', { status: 404, commit: NEW }],
    ['a Worker that does not start', { status: 500 }],
  ])('broken: %s', (_, check) => {
    expect(verdict([ok, { path: '/sign-in', ...check }], NEW)).toBe('broken')
  })

  test.each([
    ['no connection', {}],
    ['a bot check', { status: 403 }],
    ['the old version still answering', { status: 200, commit: OLD }],
    ['an error from the old version', { status: 500, commit: OLD }],
  ])('unknown: %s', (_, check) => {
    expect(verdict([ok, { path: '/sign-in', ...check }], NEW)).toBe('unknown')
  })
})

describe('Smoke test rounds', () => {
  test('tries again until the new version answers', async () => {
    let calls = 0
    const result = await smokeTest('https://app.example', NEW, {
      // The first round (three pages) comes from the old version.
      request: () => Promise.resolve(answer(200, ++calls > 3 ? NEW : OLD)),
      waitMs: 0,
    })
    expect(result.verdict).toBe('ok')
    expect(calls).toBe(6)
  })

  test('gives up after the last round', async () => {
    const result = await smokeTest('https://app.example', NEW, {
      request: () => Promise.reject(new TypeError('fetch failed')),
      attempts: 2,
      waitMs: 0,
    })
    expect(result.verdict).toBe('unknown')
    expect(result.checks).toContainEqual({ path: '/offline' })
  })
})
