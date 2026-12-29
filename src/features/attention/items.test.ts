import { describe, expect, test } from 'vitest'
import type { ChargePeriods } from '#/features/recurring-amounts/charges'
import {
  attentionItems,
  attentionPath,
  attentionRows,
  type AttentionFlat,
  type AttentionItem,
  type AttentionTenancy,
} from './items'
import { tenantNamed } from '#/test/tenants'

const CHARGES: ChargePeriods = {
  maintenance: [{ validFrom: '2026-01-01', validTo: null, value: 25000 }],
  financing: [],
  exceptions: {},
}

const NO_CHARGES: ChargePeriods = {
  maintenance: [],
  financing: [],
  exceptions: {},
}

const COMPANY = {
  name: 'As Oy Kuusikuja',
  businessId: '2345678-0',
  apartmentNumber: 'B 12',
}

function tenancy(overrides: Partial<AttentionTenancy> = {}): AttentionTenancy {
  return {
    id: 't1',
    tenants: [tenantNamed('Aino Koski')],
    contractMade: '2026-11-20',
    validFrom: '2026-12-01',
    validTo: null,
    dueDay: 5,
    deposit: null,
    rent: [{ validFrom: '2026-12-01', validTo: null, value: 89000 }],
    rentExceptions: [],
    occupants: [],
    fees: [],
    ...overrides,
  }
}

function flat(overrides: Partial<AttentionFlat> = {}): AttentionFlat {
  return {
    id: 'kuusikuja',
    streetAddress: 'Kuusikuja 3 B 12',
    archived: false,
    standing: 'active',
    housingCompany: COMPANY,
    tenancies: [],
    payments: [],
    charges: CHARGES,
    treatments: [],
    ownedFrom: '2020-01-01',
    returned: new Set(),
    ...overrides,
  }
}

const pay = (tenancyId: string, month: string, amount: number) => ({
  tenancyId,
  month,
  amount,
  paidOn: `${month}-05`,
})

function items(flats: AttentionFlat[], today: string): AttentionItem[] {
  return attentionItems({ today, locale: 'fi', flats })
}

const kindsOf = (list: AttentionItem[]) =>
  list.map((item) => `${item.kind}:${item.propertyId}`)

/** December 2026 and January 2027 unpaid on 2027-01-20. */
const unpaidFlat = (id: string, streetAddress: string) =>
  flat({ id, streetAddress, tenancies: [tenancy({ id: `t-${id}` })] })

const noChargesFlat = (id: string, streetAddress: string) =>
  flat({ id, streetAddress, charges: NO_CHARGES })

describe('What needs attention', () => {
  test('A free user sees what needs attention', () => {
    const list = items(
      [unpaidFlat('kuusikuja', 'Kuusikuja 3 B 12')],
      '2027-01-20',
    )
    expect(kindsOf(list)).toEqual(['rent_unpaid:kuusikuja'])
  })

  test("A member with recording rights sees the flat's items", () => {
    const list = items(
      [
        {
          ...unpaidFlat('kuusikuja', 'Kuusikuja 3 B 12'),
          standing: 'recorder',
        },
      ],
      '2027-01-20',
    )
    expect(kindsOf(list)).toEqual(['rent_unpaid:kuusikuja'])
  })

  test('A member without recording rights sees none', () => {
    const list = items(
      [{ ...unpaidFlat('kuusikuja', 'Kuusikuja 3 B 12'), standing: 'member' }],
      '2027-01-20',
    )
    expect(list).toEqual([])
  })

  test('A read-only flat has no items', () => {
    const list = items(
      [
        unpaidFlat('kuusikuja', 'Kuusikuja 3 B 12'),
        {
          ...unpaidFlat('koivupolku', 'Koivupolku 7 A 4'),
          standing: 'readOnly',
        },
      ],
      '2027-01-20',
    )
    expect(kindsOf(list)).toEqual(['rent_unpaid:kuusikuja'])
  })

  test('An archived flat has no items', () => {
    const list = items(
      [{ ...unpaidFlat('koivupolku', 'Koivupolku 7 A 4'), archived: true }],
      '2027-01-20',
    )
    expect(list).toEqual([])
  })

  test('A vacant flat is not an item', () => {
    expect(items([flat({ id: 'rantatie' })], '2027-01-20')).toEqual([])
  })

  test('The most urgent kind comes first', () => {
    const koivupolku = flat({
      id: 'koivupolku',
      streetAddress: 'Koivupolku 7 A 4',
      tenancies: [
        tenancy({
          id: 't2',
          tenants: [tenantNamed('Mikko Lehtinen')],
          validTo: '2026-12-31',
          deposit: 178000,
        }),
      ],
      payments: [pay('t2', '2026-12', 89000)],
    })
    const list = items(
      [unpaidFlat('kuusikuja', 'Kuusikuja 3 B 12'), koivupolku],
      '2027-01-20',
    )
    expect(kindsOf(list)).toEqual([
      'deposit_return:koivupolku',
      'rent_unpaid:kuusikuja',
    ])
  })
})

describe('A deposit not returned needs attention', () => {
  const ended = (returned: string[] = []) =>
    flat({
      id: 'koivupolku',
      streetAddress: 'Koivupolku 7 A 4',
      tenancies: [
        tenancy({
          id: 't2',
          tenants: [tenantNamed('Mikko Lehtinen')],
          validTo: '2026-12-31',
          deposit: 178000,
        }),
      ],
      payments: [pay('t2', '2026-12', 89000)],
      returned: new Set(returned),
    })

  test('A deposit after the tenancy ended', () => {
    const [item] = items([ended()], '2027-01-05')
    expect(item).toMatchObject({
      kind: 'deposit_return',
      propertyId: 'koivupolku',
      tenants: [tenantNamed('Mikko Lehtinen')],
      deadline: '2027-01-14',
    })
    expect(attentionPath(item)).toBe(
      '/properties/koivupolku/tenancy/t2/deposit',
    )
  })

  test('A deposit past its deadline stays', () => {
    const [item] = items([ended()], '2027-01-20')
    expect(item).toMatchObject({
      kind: 'deposit_return',
      deadline: '2027-01-14',
    })
  })

  test('A recorded return has no item', () => {
    expect(items([ended(['t2'])], '2027-01-08')).toEqual([])
  })
})

describe('Unpaid rent needs attention', () => {
  const january = (overrides: Partial<AttentionTenancy> = {}) =>
    flat({
      tenancies: [
        tenancy({
          validFrom: '2027-01-01',
          rent: [{ validFrom: '2027-01-01', validTo: null, value: 89000 }],
          ...overrides,
        }),
      ],
    })

  test('One unpaid month', () => {
    const [item] = items([january()], '2027-01-06')
    expect(item).toMatchObject({
      kind: 'rent_unpaid',
      tenants: [tenantNamed('Aino Koski')],
      months: ['2027-01'],
      missing: 89000,
    })
    expect(attentionPath(item)).toBe('/properties/kuusikuja/rent/t1/2027-01')
  })

  test('Nothing on the due date itself', () => {
    expect(items([january()], '2027-01-05')).toEqual([])
  })

  test('Several months are one item', () => {
    const several = flat({
      tenancies: [
        tenancy({
          validFrom: '2026-10-01',
          rent: [{ validFrom: '2026-10-01', validTo: null, value: 89000 }],
        }),
      ],
      payments: [pay('t1', '2026-10', 50000)],
    })
    const list = items([several], '2027-01-20')
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({
      kind: 'rent_unpaid',
      months: ['2026-10', '2026-11', '2026-12', '2027-01'],
      missing: 306000,
    })
    expect(attentionPath(list[0])).toBe('/properties/kuusikuja/rent?year=2026')
  })

  test('A month before the previous year is not listed', () => {
    const old = flat({
      tenancies: [
        tenancy({
          validFrom: '2025-12-01',
          validTo: '2025-12-31',
          rent: [{ validFrom: '2025-12-01', validTo: null, value: 89000 }],
        }),
      ],
    })
    expect(items([old], '2027-01-20')).toEqual([])
  })
})

describe('A tenancy ending needs attention', () => {
  const fixedTerm = (later: AttentionTenancy[] = []) =>
    flat({
      id: 'koivupolku',
      streetAddress: 'Koivupolku 7 A 4',
      tenancies: [
        tenancy({
          id: 't2',
          tenants: [tenantNamed('Mikko Lehtinen')],
          validFrom: '2027-01-01',
          validTo: '2027-03-31',
          rent: [{ validFrom: '2027-01-01', validTo: null, value: 89000 }],
        }),
        ...later,
      ],
      payments: ['2027-01', '2027-02', '2027-03'].map((month) =>
        pay('t2', month, 89000),
      ),
    })

  test('Fourteen days before the last rent day', () => {
    expect(items([fixedTerm()], '2027-03-16')).toEqual([])
    const [item] = items([fixedTerm()], '2027-03-17')
    expect(item).toMatchObject({
      kind: 'tenancy_ending',
      lastRentDay: '2027-03-31',
    })
    expect(attentionPath(item)).toBe('/properties/koivupolku/tenancy')
  })

  test('A next tenant is already added', () => {
    const next = tenancy({
      id: 't3',
      tenants: [tenantNamed('Sara Niemi')],
      validFrom: '2027-04-01',
    })
    expect(items([fixedTerm([next])], '2027-03-20')).toEqual([])
  })

  test('The day after the last rent day', () => {
    expect(items([fixedTerm()], '2027-04-01')).toEqual([])
  })
})

describe('A contract not made needs attention', () => {
  /** A tenancy whose contract isn't made; its rent isn't due in the tests. */
  const pending = (
    id: string,
    streetAddress: string,
    overrides: Partial<AttentionTenancy> = {},
  ) =>
    flat({
      id,
      streetAddress,
      tenancies: [
        tenancy({
          id: `t-${id}`,
          tenants: [tenantNamed('Sara Niemi')],
          contractMade: null,
          validFrom: '2027-02-01',
          rent: [],
          ...overrides,
        }),
      ],
    })
  const koivupolku = (overrides: Partial<AttentionTenancy> = {}) =>
    pending('koivupolku', 'Koivupolku 7 A 4', overrides)
  const contracts = (flats: AttentionFlat[], today: string) =>
    items(flats, today).filter((item) => item.kind === 'contract_not_made')

  test('The day after the start', () => {
    expect(contracts([koivupolku()], '2027-02-01')).toEqual([])
    const list = contracts([koivupolku()], '2027-02-02')
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({
      tenants: [tenantNamed('Sara Niemi')],
      start: '2027-02-01',
    })
    expect(attentionPath(list[0])).toBe('/properties/koivupolku/tenancy')
  })

  test('A contract marked made has no item', () => {
    expect(
      contracts([koivupolku({ contractMade: '2027-02-05' })], '2027-02-05'),
    ).toEqual([])
  })

  test('An ended tenancy has no contract item', () => {
    const ended = koivupolku({ validTo: '2027-05-31' })
    expect(contracts([ended], '2027-05-31')).toHaveLength(1)
    expect(contracts([ended], '2027-06-01')).toEqual([])
  })

  test('Contract items are ordered by their start', () => {
    expect(
      kindsOf(
        contracts(
          [
            koivupolku(),
            pending('kuusikuja', 'Kuusikuja 3 B 12', {
              validFrom: '2027-01-15',
            }),
          ],
          '2027-03-01',
        ),
      ),
    ).toEqual(['contract_not_made:kuusikuja', 'contract_not_made:koivupolku'])
  })

  test('comes after a tenancy ending and before missing details', () => {
    const list = items(
      [
        noChargesFlat('rantatie', 'Rantatie 15 C 21'),
        koivupolku({ validTo: '2027-03-31' }),
      ],
      '2027-03-20',
    )
    expect(list.map((item) => item.kind)).toEqual([
      'tenancy_ending',
      'contract_not_made',
      'charges_missing',
    ])
  })
})

describe('Missing flat details need attention', () => {
  test('A new flat without charges', () => {
    const [item] = items(
      [noChargesFlat('kuusikuja', 'Kuusikuja 3 B 12')],
      '2027-01-20',
    )
    expect(item.kind).toBe('charges_missing')
    expect(attentionPath(item)).toBe('/properties/kuusikuja/amounts')
  })

  test('Charges added', () => {
    expect(items([flat()], '2027-01-20')).toEqual([])
  })

  test('A financing charge without a treatment', () => {
    const untreated = flat({
      charges: {
        ...CHARGES,
        financing: [
          {
            id: 'f1',
            name: null,
            periods: [{ validFrom: '2026-07-01', validTo: null, value: 12000 }],
          },
        ],
      },
    })
    const [item] = items([untreated], '2027-01-20')
    expect(item.kind).toBe('treatment_not_set')
    expect(item).toMatchObject({
      months: [
        '2026-07',
        '2026-08',
        '2026-09',
        '2026-10',
        '2026-11',
        '2026-12',
        '2027-01',
      ],
    })
    expect(attentionPath(item)).toBe(
      '/properties/kuusikuja/amounts/treatment?from=2026-07-01',
    )
    const treated = {
      ...untreated,
      treatments: [
        {
          validFrom: '2026-07-01',
          validTo: null,
          value: 'income_recognised' as const,
        },
      ],
    }
    expect(items([treated], '2027-01-20')).toEqual([])
  })

  test('A treatment set later than the financing charge', () => {
    const [item] = items(
      [
        flat({
          charges: {
            ...CHARGES,
            financing: [
              {
                id: 'f1',
                name: null,
                periods: [
                  { validFrom: '2026-01-01', validTo: null, value: 12000 },
                ],
              },
            ],
          },
          treatments: [
            { validFrom: '2026-07-01', validTo: null, value: 'capitalised' },
          ],
        }),
      ],
      '2027-01-20',
    )
    expect(item).toMatchObject({
      kind: 'treatment_not_set',
      months: [
        '2026-01',
        '2026-02',
        '2026-03',
        '2026-04',
        '2026-05',
        '2026-06',
      ],
    })
    expect(attentionPath(item)).toBe(
      '/properties/kuusikuja/amounts/treatment?from=2026-01-01',
    )
  })

  test("Months before the ownership don't count", () => {
    const [item] = items(
      [
        flat({
          ownedFrom: '2026-04-15',
          charges: {
            ...CHARGES,
            financing: [
              {
                id: 'f1',
                name: null,
                periods: [
                  { validFrom: '2026-01-01', validTo: null, value: 12000 },
                ],
              },
            ],
          },
        }),
      ],
      '2027-01-20',
    )
    expect(item).toMatchObject({ kind: 'treatment_not_set' })
    expect(item.kind === 'treatment_not_set' && item.months).toHaveLength(10)
    expect(attentionPath(item)).toBe(
      '/properties/kuusikuja/amounts/treatment?from=2026-04-01',
    )
  })

  test('The treatment set for the earlier months', () => {
    expect(
      items(
        [
          flat({
            charges: {
              ...CHARGES,
              financing: [
                {
                  id: 'f1',
                  name: null,
                  periods: [
                    { validFrom: '2026-01-01', validTo: null, value: 12000 },
                  ],
                },
              ],
            },
            treatments: [
              { validFrom: '2026-01-01', validTo: null, value: 'capitalised' },
            ],
          }),
        ],
        '2027-01-20',
      ),
    ).toEqual([])
  })

  test('The Business ID is missing', () => {
    const [item] = items(
      [flat({ housingCompany: { ...COMPANY, businessId: null } })],
      '2027-01-20',
    )
    expect(item).toMatchObject({
      kind: 'housing_details_missing',
      missing: ['business_id'],
    })
    expect(attentionPath(item)).toBe('/properties/kuusikuja/edit')
  })
})

describe('Grouping what needs attention', () => {
  const rentFlats = [
    unpaidFlat('a-rent', 'Aleksanterinkatu 1'),
    unpaidFlat('b-rent', 'Bulevardi 2'),
  ]
  const chargeFlats = [
    noChargesFlat('c-1', 'Kuusikuja 3'),
    noChargesFlat('c-2', 'Koivupolku 7'),
    noChargesFlat('c-3', 'Rantatie 15'),
    noChargesFlat('c-4', 'Hallilantie 12'),
  ]

  test('Five items are listed one by one', () => {
    const list = items([...chargeFlats.slice(0, 3), ...rentFlats], '2027-01-20')
    const rows = attentionRows(list)
    expect(rows).toHaveLength(5)
    expect(rows.every((row) => row.type === 'item')).toBe(true)
    expect(
      rows.slice(0, 2).map((row) => row.type === 'item' && row.item.kind),
    ).toEqual(['rent_unpaid', 'rent_unpaid'])
  })

  test('More items are grouped by kind', () => {
    const deposit = flat({
      id: 'koivupolku',
      streetAddress: 'Koivupolku 7 A 4',
      tenancies: [
        tenancy({ id: 't2', validTo: '2026-12-31', deposit: 178000 }),
      ],
      payments: [pay('t2', '2026-12', 89000)],
    })
    const list = items([...chargeFlats, rentFlats[0], deposit], '2027-01-20')
    expect(list).toHaveLength(6)
    const rows = attentionRows(list)
    expect(
      rows.map((row) =>
        row.type === 'item'
          ? row.item.kind
          : `${row.kind}:${String(row.flats)}`,
      ),
    ).toEqual(['deposit_return', 'rent_unpaid', 'charges_missing:4'])
  })

  test('A group opens in place', () => {
    const list = items([...chargeFlats, ...rentFlats], '2027-01-20')
    const group = attentionRows(list).find(
      (row) => row.type === 'group' && row.kind === 'charges_missing',
    )
    if (group?.type !== 'group') {
      throw new Error('expected a group row')
    }
    expect(group.items.map((item) => item.streetAddress)).toEqual([
      'Hallilantie 12',
      'Koivupolku 7',
      'Kuusikuja 3',
      'Rantatie 15',
    ])
    expect(attentionPath(group.items[0])).toBe('/properties/c-4/amounts')
  })
})
