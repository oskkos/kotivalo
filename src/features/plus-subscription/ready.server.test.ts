import { describe, expect, test } from 'vitest'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import type { TenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { flatsWithoutRentAccount } from './ready.server'

type Properties = Pick<PropertyRepository, 'listForUser' | 'rolesForUser'>
type Tenancies = Pick<TenancyRepository, 'forProperties' | 'rentAccountsFor'>

const flat = (id: string) => ({ id, streetAddress: id })
const tenancy = (propertyId: string, validTo: string | null = null) => ({
  id: `t-${propertyId}`,
  propertyId,
  validFrom: '2026-01-01',
  validTo,
})

describe('flatsWithoutRentAccount', () => {
  test('has the owned flats whose current tenancy has no account', async () => {
    const result = await flatsWithoutRentAccount({
      userId: 'annika',
      properties: {
        listForUser: () =>
          Promise.resolve(
            ['missing', 'set', 'vacant', 'ended', 'member'].map(flat),
          ),
        rolesForUser: () =>
          Promise.resolve({
            missing: { role: 'owner', recording: false },
            set: { role: 'owner', recording: false },
            vacant: { role: 'owner', recording: false },
            ended: { role: 'owner', recording: false },
            member: { role: 'member', recording: true },
          }),
      } as unknown as Properties,
      tenancies: {
        forProperties: () =>
          Promise.resolve([
            tenancy('missing'),
            tenancy('set'),
            tenancy('ended', '2026-06-30'),
            tenancy('member'),
          ]),
        rentAccountsFor: (ids: string[]) => {
          expect(ids).toEqual(['t-missing', 't-set'])
          return Promise.resolve({
            't-set': { iban: 'FI21', holder: 'A', reference: null },
          })
        },
      } as unknown as Tenancies,
      now: () => new Date('2027-01-10T12:00:00Z'),
    })

    expect(result).toEqual([{ id: 'missing', streetAddress: 'missing' }])
  })
})
