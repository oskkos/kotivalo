import { describe, expect, test } from 'vitest'
import { MAX_PLAINTEXT_BYTES } from '#/server/push/encrypt'
import { type PushItem, pushPayload } from './notification'

const rent: PushItem = {
  kind: 'rent_late',
  address: 'Koivupolku 7 A 4',
  repeat: false,
  path: '/properties/p1/rent/t1/2027-01',
}
const ending: PushItem = {
  kind: 'tenancy_ending',
  address: 'Kuusikuja 3 B 12',
  repeat: false,
  path: '/properties/p2/tenancy',
}

describe('The reminder notification', () => {
  test('One reminder', () => {
    expect(pushPayload([rent], 'fi')).toEqual({
      title: 'Vuokra myöhässä',
      body: 'Koivupolku 7 A 4',
      path: '/properties/p1/rent/t1/2027-01',
      tag: 'kotivalo-reminders',
    })
  })

  test('Two flats in one notification', () => {
    const payload = pushPayload([rent, ending], 'fi')

    expect(payload.title).toBe('2 muistutusta')
    expect(payload.body.split('\n')).toEqual([
      'Vuokra myöhässä · Koivupolku 7 A 4',
      'Vuokrasuhde päättymässä · Kuusikuja 3 B 12',
    ])
    expect(payload.path).toBe(rent.path)
  })

  test("The notification follows the user's language", () => {
    expect(pushPayload([rent], 'sv').title).toBe('Hyran försenad')
    expect(pushPayload([rent], 'en').title).toBe('Rent late')
  })

  test('a repeat is marked', () => {
    expect(pushPayload([{ ...rent, repeat: true }], 'fi').title).toBe(
      'Toinen muistutus: Vuokra myöhässä',
    )
  })

  test('at most four lines, then the number of the rest', () => {
    const items: [PushItem, ...PushItem[]] = [
      rent,
      ...Array.from({ length: 6 }, (_, n) => ({
        ...ending,
        address: `Kuusikuja ${String(n)}`,
      })),
    ]

    const payload = pushPayload(items, 'fi')

    expect(payload.title).toBe('7 muistutusta')
    const lines = payload.body.split('\n')
    expect(lines).toHaveLength(5)
    expect(lines[4]).toBe('+3 muuta')
  })

  test('stays well inside one encrypted record with long addresses', () => {
    const long = 'Pitkä Esimerkkikatu 123 A 45 '.repeat(8)
    const items: [PushItem, ...PushItem[]] = [
      {
        ...rent,
        address: long,
        path: `/properties/${'x'.repeat(36)}/rent/${'y'.repeat(36)}/2027-01`,
      },
      ...Array.from({ length: 30 }, () => ({ ...ending, address: long })),
    ]

    for (const locale of ['fi', 'sv', 'en'] as const) {
      const bytes = new TextEncoder().encode(
        JSON.stringify(pushPayload(items, locale)),
      ).length
      expect(bytes).toBeLessThan(3000)
      expect(bytes).toBeLessThan(MAX_PLAINTEXT_BYTES)
    }
  })
})
