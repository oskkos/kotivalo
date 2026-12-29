import { describe, expect, test } from 'vitest'
import { splitName } from './tenants'

describe('splitName', () => {
  test('divides at the first space', () => {
    expect(splitName('Aino Maria Koski')).toEqual({
      firstName: 'Aino',
      lastName: 'Maria Koski',
    })
  })

  test('a name without a space is a first name', () => {
    expect(splitName('Aino')).toEqual({ firstName: 'Aino', lastName: null })
  })

  test('ignores spaces around the name and keeps two people in one name', () => {
    expect(splitName('  Aino ja Mikko Koski ')).toEqual({
      firstName: 'Aino',
      lastName: 'ja Mikko Koski',
    })
  })
})
