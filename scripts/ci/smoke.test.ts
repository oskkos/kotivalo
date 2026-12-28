import { describe, expect, test } from 'vitest'
import {
  checkDemoDocuments,
  checkWwwRedirect,
  hasWww,
  isDemoOrigin,
  smokeTest,
  verdict,
} from './smoke.ts'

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

describe('The www redirect', () => {
  const redirect = (status: number, location?: string) => () =>
    Promise.resolve(
      new Response(null, {
        status,
        headers: location ? { location } : {},
      }),
    )

  test('ok when www redirects permanently to the bare origin', async () => {
    const requested: string[] = []
    const result = await checkWwwRedirect('https://kotivalo.app', (url) => {
      requested.push(url instanceof Request ? url.url : url.toString())
      return redirect(301, 'https://kotivalo.app/')()
    })
    expect(result.ok).toBe(true)
    expect(requested).toEqual(['https://www.kotivalo.app/'])
  })

  test.each([
    ['a page served on www', redirect(200)],
    ['a temporary redirect', redirect(302, 'https://kotivalo.app/')],
    ['a redirect elsewhere', redirect(301, 'https://example.com/')],
    ['no connection', () => Promise.reject(new Error('offline'))],
  ])('not ok: %s', async (_, request) => {
    expect((await checkWwwRedirect('https://kotivalo.app', request)).ok).toBe(
      false,
    )
  })
})

test('only production is checked for the www redirect', () => {
  expect(hasWww('https://kotivalo.app')).toBe(true)
  expect(hasWww('https://demo.kotivalo.app')).toBe(false)
  expect(hasWww('https://staging.kotivalo.app')).toBe(false)
})

describe('The demo starts over every night', () => {
  const flat = '1837e470-4845-415f-9440-ac35b374b0e0'
  const list = `<a href="/properties/new">+</a><a href="/properties/${flat}">Koivukatu</a>`

  /** The demo, with the flats list and the documents page's status. */
  const demo = (html: string, documents: number) => {
    const requested: { path: string; cookie: string | null }[] = []
    const request: typeof fetch = (input, init) => {
      const { url, headers } = new Request(input, init)
      const path = new URL(url).pathname
      requested.push({ path, cookie: headers.get('cookie') })
      return Promise.resolve(
        path === '/'
          ? new Response(html)
          : new Response('page', { status: documents }),
      )
    }
    return {
      requested,
      check: () => checkDemoDocuments('https://demo.kotivalo.app', request),
    }
  }

  test("A flat's documents page that fails stops the workflow", async () => {
    const working = demo(list, 200)
    expect(await working.check()).toBeUndefined()
    expect(working.requested).toEqual([
      { path: '/', cookie: 'kotivalo_demo=annika' },
      { path: `/properties/${flat}/documents`, cookie: 'kotivalo_demo=annika' },
    ])

    expect(await demo(list, 500).check()).toBe(
      `/properties/${flat}/documents answered 500, not 200`,
    )
  })

  test('a flats list without a flat, or no connection, is a failure', async () => {
    expect(await demo('<a href="/properties/new">+</a>', 200).check()).toBe(
      'the flats list has no flat to open (status 200)',
    )
    expect(
      await checkDemoDocuments('https://demo.kotivalo.app', () =>
        Promise.reject(new Error('offline')),
      ),
    ).toBe('no response (Error: offline)')
  })

  test('only the demo is checked', () => {
    expect(isDemoOrigin('https://demo.kotivalo.app')).toBe(true)
    expect(isDemoOrigin('https://kotivalo.app')).toBe(false)
    expect(isDemoOrigin('https://staging.kotivalo.app')).toBe(false)
  })
})
