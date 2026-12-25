import { describe, expect, test } from 'vitest'
import { createSeal } from './seal.server'

const SECRET = 'a secret of at least some length'

describe('createSeal', () => {
  const seal = createSeal(SECRET)

  test('opens its own text', async () => {
    const text = await seal.seal('reading', '{"name":"Tilinpäätös 2022 ✓"}')

    expect(await seal.open('reading', text)).toBe(
      '{"name":"Tilinpäätös 2022 ✓"}',
    )
  })

  test('does not open a changed text', async () => {
    const [body, signature] = (await seal.seal('reading', 'one')).split('.')
    const other = (await seal.seal('reading', 'two')).split('.')[0]

    expect(await seal.open('reading', `${other}.${signature}`)).toBeUndefined()
    expect(await seal.open('reading', `${body}.`)).toBeUndefined()
    expect(await seal.open('reading', body)).toBeUndefined()
  })

  test('does not open a text of another purpose', async () => {
    const text = await seal.seal('reading', 'one')

    expect(await seal.open('something-else', text)).toBeUndefined()
  })

  test('does not open a text of another secret', async () => {
    const text = await createSeal('another secret altogether').seal(
      'reading',
      'one',
    )

    expect(await seal.open('reading', text)).toBeUndefined()
  })

  test('does not open garbage', async () => {
    for (const text of ['', '.', 'a.b.c', 'äö.äö', '!!!.???', 'abcde.abcde']) {
      expect(await seal.open('reading', text)).toBeUndefined()
    }
  })
})
