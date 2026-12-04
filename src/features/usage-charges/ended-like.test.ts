import { describe, expect, test } from 'vitest'
import { endedLike } from './ended-like'
import type { UsageChargePeriods } from './months'

const charge = (
  id: string,
  kind: UsageChargePeriods['kind'],
  description: string | null,
  endsOn: string | null,
): UsageChargePeriods => ({
  id,
  kind,
  basis: 'fixed',
  description,
  periods:
    endsOn === null
      ? [{ validFrom: '2025-01-01', validTo: null, value: 1314 }]
      : [
          { validFrom: '2025-01-01', validTo: endsOn, value: 1314 },
          { validFrom: nextDay(endsOn), validTo: null, value: 0 },
        ],
})
const nextDay = (day: string) =>
  new Date(Date.parse(day) + 86_400_000).toISOString().slice(0, 10)

const today = '2026-12-04'

describe('The ended usage charge a new one looks like', () => {
  test('the same kind', () => {
    const sauna = charge('sauna', 'sauna', null, '2025-11-30')
    expect(
      endedLike([sauna], today, { kind: 'sauna', description: '' }),
    ).toEqual({ charge: sauna, endedOn: '2025-11-30' })
    expect(
      endedLike([sauna], today, { kind: 'parking', description: '' }),
    ).toBeUndefined()
  })

  test('other by description, ignoring case and surrounding spaces', () => {
    const telia = charge('telia', 'other', 'Telia netti', '2025-11-30')
    expect(
      endedLike([telia], today, { kind: 'other', description: ' telia NETTI ' })
        ?.charge.id,
    ).toBe('telia')
    expect(
      endedLike([telia], today, { kind: 'other', description: 'Laundry' }),
    ).toBeUndefined()
  })

  test('the newest ended one', () => {
    const older = charge('a', 'sauna', null, '2025-06-30')
    const newer = charge('b', 'sauna', null, '2026-02-28')
    expect(
      endedLike([newer, older], today, { kind: 'sauna', description: '' })
        ?.charge.id,
    ).toBe('b')
  })

  test('none for a charge in effect', () => {
    expect(
      endedLike([charge('a', 'sauna', null, null)], today, {
        kind: 'sauna',
        description: '',
      }),
    ).toBeUndefined()
  })
})
