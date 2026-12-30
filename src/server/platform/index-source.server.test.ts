import { describe, expect, test } from 'vitest'
import fixture from '#/server/index-figures/fixtures/11xl-top3.json'
import { FIXED_FIGURES } from '#/server/index-figures/fixed-figures'
import { IndexError } from '#/server/index-figures/index-figures'
import {
  createFixedSource,
  createIndexSource,
  createStatfinSource,
  STATFIN_URL,
} from './index-source.server'

interface Call {
  url: string
  init: RequestInit
}

/** A `fetch` that answers as given and keeps what it was asked. */
function fakeFetch(respond: () => Promise<Response>) {
  const calls: Call[] = []
  const fetcher = ((url: string, init: RequestInit) => {
    calls.push({ url, init })
    return respond()
  }) as unknown as typeof fetch
  return { fetcher, calls }
}

const json = (body: unknown, status = 200) =>
  Promise.resolve(Response.json(body, { status }))

describe('The Statistics Finland source', () => {
  test('asks the table 11xl for the latest months', async () => {
    const { fetcher, calls } = fakeFetch(() => json(fixture))
    const figures = await createStatfinSource({ fetch: fetcher }).read(
      'cost_of_living_1951',
      24,
    )
    expect(figures.at(-1)).toEqual({ month: '2026-11-01', figure: 2409 })
    expect(calls).toHaveLength(1)
    expect(calls[0]?.url).toBe(STATFIN_URL)
    expect(calls[0]?.init.method).toBe('POST')
    expect(JSON.parse(calls[0]?.init.body as string)).toEqual({
      query: [
        {
          code: 'contentscode',
          selection: { filter: 'item', values: ['khi-pisteluku'] },
        },
        {
          code: 'timeperiod_m',
          selection: { filter: 'top', values: ['24'] },
        },
      ],
      response: { format: 'json-stat2' },
    })
  })

  test('asks for every month when no number is given', async () => {
    const { fetcher, calls } = fakeFetch(() => json(fixture))
    await createStatfinSource({ fetch: fetcher }).read('cost_of_living_1951')
    const body = JSON.parse(calls[0]?.init.body as string) as {
      query: { selection: unknown }[]
    }
    expect(body.query[1]?.selection).toEqual({ filter: 'all', values: ['*'] })
  })

  test('sends nothing about anyone: no cookies, no credentials', async () => {
    const { fetcher, calls } = fakeFetch(() => json(fixture))
    await createStatfinSource({ fetch: fetcher }).read('cost_of_living_1951', 3)
    expect(calls[0]?.init.headers).toEqual({
      'Content-Type': 'application/json',
    })
  })

  test.each([429, 500, 503])('a %i is unavailable', async (status) => {
    const { fetcher } = fakeFetch(() => json({}, status))
    await expect(
      createStatfinSource({ fetch: fetcher }).read('cost_of_living_1951'),
    ).rejects.toMatchObject({ failure: 'unavailable' })
  })

  test.each([400, 404, 410])(
    'a %i says the table or the query changed',
    async (status) => {
      const { fetcher } = fakeFetch(() => json({}, status))
      await expect(
        createStatfinSource({ fetch: fetcher }).read('cost_of_living_1951'),
      ).rejects.toMatchObject({ failure: 'invalid' })
    },
  )

  test('a connection that fails is unavailable', async () => {
    const { fetcher } = fakeFetch(() => Promise.reject(new TypeError('fail')))
    await expect(
      createStatfinSource({ fetch: fetcher }).read('cost_of_living_1951'),
    ).rejects.toMatchObject({ failure: 'unavailable' })
  })

  test('a call that takes too long is given up', async () => {
    const { fetcher } = fakeFetch(() => new Promise<Response>(() => undefined))
    // The fake never answers, so the signal is what ends the wait.
    const slow: typeof fetch = (url, init) =>
      new Promise((_resolve, reject) => {
        void fetcher(url, init)
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('timed out', 'TimeoutError'))
        })
      })
    await expect(
      createStatfinSource({ fetch: slow, timeoutMs: 20 }).read(
        'cost_of_living_1951',
      ),
    ).rejects.toMatchObject({ failure: 'unavailable' })
  })

  test('an answer cut off while it is read is unavailable', async () => {
    // The status arrived, then the body never ends: the signal ends the wait.
    const stalled: typeof fetch = (_url, init) =>
      Promise.resolve(
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode('{"version":'))
              init?.signal?.addEventListener('abort', () => {
                controller.error(new DOMException('timed out', 'TimeoutError'))
              })
            },
          }),
        ),
      )
    await expect(
      createStatfinSource({ fetch: stalled, timeoutMs: 20 }).read(
        'cost_of_living_1951',
      ),
    ).rejects.toMatchObject({ failure: 'unavailable' })
  })

  test('an answer that is not JSON or has no months is invalid', async () => {
    const html = fakeFetch(() => Promise.resolve(new Response('<html>')))
    await expect(
      createStatfinSource({ fetch: html.fetcher }).read('cost_of_living_1951'),
    ).rejects.toMatchObject({ failure: 'invalid' })
    const empty = fakeFetch(() => json({ version: '2.0' }))
    await expect(
      createStatfinSource({ fetch: empty.fetcher }).read('cost_of_living_1951'),
    ).rejects.toBeInstanceOf(IndexError)
  })
})

describe('The fixed source', () => {
  test('gives the committed figures, or the latest few', async () => {
    const source = createFixedSource({})
    expect(await source.read('cost_of_living_1951')).toEqual([...FIXED_FIGURES])
    expect(await source.read('cost_of_living_1951', 2)).toEqual(
      FIXED_FIGURES.slice(-2),
    )
    expect(source.cached).toBe(false)
  })

  test('has the figures the specs use', async () => {
    const figures = await createFixedSource({}).read('cost_of_living_1951')
    const at = (month: string) =>
      figures.find((f) => f.month === `${month}-01`)?.figure
    expect([
      at('2023-12'),
      at('2024-11'),
      at('2025-11'),
      at('2026-11'),
    ]).toEqual([2316, 2334, 2333, 2409])
  })

  test('fails when told to', async () => {
    await expect(
      createFixedSource({ failing: true }).read('cost_of_living_1951'),
    ).rejects.toMatchObject({ failure: 'unavailable' })
  })
})

describe('Choosing the source', () => {
  test('INDEX_SOURCE picks one, and an unknown value is refused', () => {
    expect(createIndexSource({ INDEX_SOURCE: 'fixed' }).cached).toBe(false)
    expect(createIndexSource({ INDEX_SOURCE: 'statfin' }).cached).toBe(true)
    expect(() => createIndexSource({ INDEX_SOURCE: 'other' })).toThrow(
      'Unknown INDEX_SOURCE',
    )
  })
})
