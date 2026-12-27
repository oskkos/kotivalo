import { describe, expect, test } from 'vitest'
import { withDemoLimit } from './demo-limit.server'

const request = new Request('http://localhost/', {
  headers: { 'cf-connecting-ip': '203.0.113.5' },
})

function limiter(success: boolean) {
  const keys: string[] = []
  return {
    keys,
    binding: {
      limit: ({ key }: { key: string }) => {
        keys.push(key)
        return Promise.resolve({ success })
      },
    },
  }
}

async function answer(APP_ENVIRONMENT: string, success: boolean) {
  const { keys, binding } = limiter(success)
  let reached = false
  const response = await withDemoLimit(
    request,
    { APP_ENVIRONMENT, DEMO_LIMIT: binding },
    () => {
      reached = true
      return Promise.resolve(new Response('ok'))
    },
  )
  return { status: response.status, reached, keys }
}

describe('The demo is not indexed and limits requests', () => {
  test('Too many requests', async () => {
    expect(await answer('demo', false)).toEqual({
      status: 429,
      reached: false,
      keys: ['203.0.113.5'],
    })
    expect(await answer('demo', true)).toMatchObject({
      status: 200,
      reached: true,
    })
  })

  test('nothing is counted outside the demo', async () => {
    expect(await answer('production', false)).toEqual({
      status: 200,
      reached: true,
      keys: [],
    })
  })
})
