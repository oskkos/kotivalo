import { describe, expect, test } from 'vitest'
import { createSeal } from '#/server/platform/seal.server'
import {
  hashFile,
  MAX_SEALED_READING_LENGTH,
  openSealedReading,
  SEAL_PURPOSE,
  SEALED_READING_LIFETIME_MS,
  sealReading,
} from './sealed-reading'
import { invoice, invoicePeriod, line } from './test-data'

const seal = createSeal('a secret of at least some length')
const NOW = new Date('2026-12-28T10:00:00Z')

const made = {
  userId: 'user-1',
  propertyId: 'flat-1',
  file: 'abc123',
  reading: invoice([
    invoicePeriod([line('maintenance', 'Hoitovastike', 22800)]),
  ]),
  pages: 2,
  pagesAsked: 12,
  model: 'mistral-ocr-latest',
}
const expected = { userId: 'user-1', propertyId: 'flat-1', file: 'abc123' }

describe('sealed reading', () => {
  test('opens for the user, flat and file it was made for', async () => {
    const text = await sealReading(seal, made, NOW)

    const opened = await openSealedReading(seal, text, expected, NOW)

    expect(opened).toMatchObject({
      ok: true,
      reading: { ...made, version: 1 },
    })
  })

  test('opens until 24 hours after it was made, and not a moment later', async () => {
    const text = await sealReading(seal, made, NOW)
    const at = (ms: number) => new Date(NOW.getTime() + ms)

    expect(
      await openSealedReading(
        seal,
        text,
        expected,
        at(SEALED_READING_LIFETIME_MS),
      ),
    ).toMatchObject({ ok: true })
    expect(
      await openSealedReading(
        seal,
        text,
        expected,
        at(SEALED_READING_LIFETIME_MS + 1),
      ),
    ).toEqual({ ok: false, problem: 'expired' })
  })

  test.each([
    ['another user', { userId: 'user-2' }, 'other_user'],
    ['another flat', { propertyId: 'flat-2' }, 'other_flat'],
    ['another file', { file: 'def456' }, 'other_file'],
  ] as const)('is refused for %s', async (_name, change, problem) => {
    const text = await sealReading(seal, made, NOW)

    expect(
      await openSealedReading(seal, text, { ...expected, ...change }, NOW),
    ).toEqual({ ok: false, problem })
  })

  test('is refused when it is not the server’s own', async () => {
    const own = await sealReading(seal, made, NOW)
    const foreign = await sealReading(
      createSeal('another secret altogether'),
      made,
      NOW,
    )
    const [body] = own.split('.')

    for (const text of [foreign, `${body}.AAAA`, 'garbage', '']) {
      expect(await openSealedReading(seal, text, expected, NOW)).toEqual({
        ok: false,
        problem: 'not_sealed',
      })
    }
  })

  test('is refused when what was sealed is not a reading', async () => {
    for (const value of [
      'not json',
      '{"version":2}',
      JSON.stringify({ ...made, version: 1, expires: 1, pages: -1 }),
    ]) {
      const text = await seal.seal(SEAL_PURPOSE, value)

      expect(await openSealedReading(seal, text, expected, NOW)).toEqual({
        ok: false,
        problem: 'invalid',
      })
    }
  })

  test('is refused when it is too long', async () => {
    const text = 'a'.repeat(MAX_SEALED_READING_LENGTH + 1)

    expect(await openSealedReading(seal, text, expected, NOW)).toEqual({
      ok: false,
      problem: 'too_long',
    })
  })
})

describe('hashFile', () => {
  test('is the SHA-256 of the bytes in hex', async () => {
    expect(await hashFile(new TextEncoder().encode('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    )
  })
})
