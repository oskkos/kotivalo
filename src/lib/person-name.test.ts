import { describe, expect, test } from 'vitest'
import { personName } from './person-name'

describe('personName', () => {
  test('shows a name as it is', () => {
    expect(personName('Jussi')).toBe('Jussi')
  })

  test.each([
    ['fi', 'Poistettu käyttäjä'],
    ['sv', 'Raderad användare'],
    ['en', 'Deleted user'],
  ] as const)('shows a deleted user in %s', (locale, text) => {
    expect(personName(null, { locale })).toBe(text)
  })
})
