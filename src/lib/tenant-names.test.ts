import { describe, expect, test } from 'vitest'
import {
  fullName,
  splitName,
  tenantFirstNames,
  tenantLabels,
  tenantNames,
} from './tenant-names'

const aino = { firstName: 'Aino', lastName: 'Koski' }
const mikko = { firstName: 'Mikko', lastName: 'Lehtinen' }

describe('fullName', () => {
  test('joins the first and the last name', () => {
    expect(fullName(aino)).toBe('Aino Koski')
  })

  test('is the first name alone without a last name', () => {
    expect(fullName({ firstName: 'Aino', lastName: null })).toBe('Aino')
  })
})

describe('tenantNames and tenantFirstNames', () => {
  test('list the tenants in each language', () => {
    expect(tenantNames([aino, mikko], 'fi')).toBe(
      'Aino Koski ja Mikko Lehtinen',
    )
    expect(tenantFirstNames([aino, mikko], 'fi')).toBe('Aino ja Mikko')
    expect(tenantFirstNames([aino, mikko], 'sv')).toBe('Aino och Mikko')
    expect(tenantFirstNames([aino, mikko], 'en')).toBe('Aino and Mikko')
  })

  test('name three tenants as a sentence lists them', () => {
    const third = { firstName: 'Sara', lastName: null }
    expect(tenantFirstNames([aino, mikko, third], 'en')).toBe(
      'Aino, Mikko and Sara',
    )
  })

  test('use full names when two first names are the same', () => {
    const matti = { firstName: 'Matti', lastName: 'Koski' }
    const other = { firstName: 'MATTI', lastName: 'Laine' }
    expect(tenantFirstNames([matti, other], 'fi')).toBe(
      'Matti Koski ja MATTI Laine',
    )
  })

  test('a tenant without a last name is named by the first name', () => {
    expect(
      tenantFirstNames([{ firstName: 'Aino', lastName: null }], 'fi'),
    ).toBe('Aino')
  })
})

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

describe('tenantLabels', () => {
  test('names tenancies by first names', () => {
    expect(
      tenantLabels(
        [
          { id: 'a', tenants: [aino] },
          { id: 'b', tenants: [mikko] },
        ],
        'fi',
      ),
    ).toEqual({ a: 'Aino', b: 'Mikko' })
  })

  test('uses full names for tenancies whose first names read the same', () => {
    const virtanen = { firstName: 'aino', lastName: 'Virtanen' }
    expect(
      tenantLabels(
        [
          { id: 'a', tenants: [aino] },
          { id: 'b', tenants: [virtanen] },
          { id: 'c', tenants: [mikko] },
        ],
        'fi',
      ),
    ).toEqual({ a: 'Aino Koski', b: 'aino Virtanen', c: 'Mikko' })
  })
})

describe("How a tenancy's tenants are named", () => {
  test('Consecutive tenants with the same first name', () => {
    const labels = tenantLabels(
      [
        { id: 't1', tenants: [{ firstName: 'Aino', lastName: 'Koski' }] },
        { id: 't2', tenants: [{ firstName: 'Aino', lastName: 'Virtanen' }] },
      ],
      'fi',
    )
    expect(labels).toEqual({ t1: 'Aino Koski', t2: 'Aino Virtanen' })
  })
})
