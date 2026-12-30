import { describe, expect, test } from 'vitest'
import type { ChangeRow } from './change'
import type { ChangeKind } from './kinds'
import { changeText } from './texts'
import { changeLink, changeView } from './view'
import { tenantNamed } from '#/test/tenants'

const base: ChangeRow = {
  id: 'c1',
  kind: 'transaction.created',
  subjectId: 'e1',
  createdAt: new Date(Date.UTC(2027, 0, 15, 12, 30)),
  actorId: 'anna',
  actorName: 'Anna',
  entry: null,
  payment: null,
  document: null,
  tenancy: null,
  usageCharge: null,
}

describe('How a change reads', () => {
  test('An added entry reads with its current details', () => {
    const view = changeView(
      {
        ...base,
        entry: { type: 'expense', category: 'annual_repair', amount: 12050 },
      },
      'bertta',
    )

    expect(view).toMatchObject({
      kind: 'transaction.created',
      own: false,
      actorName: 'Anna',
      details: {
        type: 'entry',
        entryType: 'expense',
        category: 'annual_repair',
        amount: 12050,
      },
    })
    expect(changeLink(view, 'flat')).toEqual({
      to: '/properties/$propertyId/transactions/$transactionId',
      params: { propertyId: 'flat', transactionId: 'e1' },
    })
  })

  test('A deleted entry shows only its kind', () => {
    const view = changeView({ ...base, kind: 'transaction.deleted' }, 'anna')

    expect(view.details).toBeNull()
    expect(changeLink(view, 'flat')).toBeNull()
  })

  test("a viewer's own change is own, and a deleted account has no name", () => {
    expect(changeView(base, 'anna').own).toBe(true)
    expect(changeView({ ...base, actorName: null }, 'bertta')).toMatchObject({
      own: false,
      actorName: null,
    })
  })

  test('A rent payment opens its month', () => {
    const view = changeView(
      {
        ...base,
        kind: 'rent_payment.recorded',
        subjectId: 'p1',
        payment: { tenancyId: 't1', month: '2027-01', amount: 89000 },
      },
      'anna',
    )

    expect(changeLink(view, 'flat')).toEqual({
      to: '/properties/$propertyId/rent/$tenancyId/$month',
      params: { propertyId: 'flat', tenancyId: 't1', month: '2027-01' },
    })
  })

  test("A year's rent marked as paid opens the year, with no amount", () => {
    const view = changeView(
      {
        ...base,
        kind: 'rent_payment.year_recorded',
        subjectId: 'p1',
        payment: { tenancyId: 't1', month: '2014-01', amount: 70000 },
      },
      'anna',
    )

    expect(view.details).toEqual({ type: 'payment_year', year: 2014 })
    expect(changeLink(view, 'flat')).toEqual({
      to: '/properties/$propertyId/rent',
      params: { propertyId: 'flat' },
      search: { year: 2014 },
    })
  })

  test('Marking a contract made is recorded', () => {
    const tenancy = {
      tenants: [tenantNamed('Sara Niemi')],
      depositReturned: false,
    }
    const view = changeView(
      { ...base, kind: 'tenancy.contract_made', subjectId: 't1', tenancy },
      'bertta',
    )

    expect(view).toMatchObject({ kind: 'tenancy.contract_made' })
    expect(view.details).toMatchObject({ type: 'tenancy' })
    expect(changeLink(view, 'flat')).toEqual({
      to: '/properties/$propertyId/tenancy/$tenancyId',
      params: { propertyId: 'flat', tenancyId: 't1' },
    })
  })

  test('changed rent increase terms open the tenancy', () => {
    const tenancy = {
      tenants: [tenantNamed('Aino Koski')],
      depositReturned: false,
    }
    for (const [kind, text] of [
      ['rent_increase.terms_added', 'Korotusehto lisätty'],
      ['rent_increase.terms_edited', 'Korotusehtoa muokattu'],
      ['rent_increase.terms_removed', 'Korotusehto poistettu'],
    ] as const) {
      const view = changeView(
        { ...base, kind, subjectId: 't1', tenancy },
        'bertta',
      )

      expect(view).toMatchObject({ kind })
      expect(changeText[kind]({ locale: 'fi' })).toBe(text)
      expect(view.details).toMatchObject({
        type: 'tenancy',
        tenants: tenancy.tenants,
      })
      expect(changeLink(view, 'flat')).toEqual({
        to: '/properties/$propertyId/tenancy/$tenancyId',
        params: { propertyId: 'flat', tenancyId: 't1' },
      })
    }
  })

  test("A year's rent marked as paid shows only its kind once the payment is deleted", () => {
    const view = changeView(
      { ...base, kind: 'rent_payment.year_recorded', subjectId: 'p1' },
      'anna',
    )

    expect(view.details).toBeNull()
    expect(changeLink(view, 'flat')).toBeNull()
  })

  test('each subject links to its page while it exists', () => {
    const tenancy = {
      tenants: [tenantNamed('Aino Koski')],
      depositReturned: true,
    }
    expect(
      changeLink(
        changeView(
          { ...base, kind: 'tenancy.ended', subjectId: 't1', tenancy },
          'a',
        ),
        'flat',
      ),
    ).toEqual({
      to: '/properties/$propertyId/tenancy/$tenancyId',
      params: { propertyId: 'flat', tenancyId: 't1' },
    })
    expect(
      changeLink(
        changeView(
          {
            ...base,
            kind: 'deposit.return_recorded',
            subjectId: 't1',
            tenancy,
          },
          'a',
        ),
        'flat',
      ),
    ).toEqual({
      to: '/properties/$propertyId/tenancy/$tenancyId/deposit',
      params: { propertyId: 'flat', tenancyId: 't1' },
    })
    expect(
      changeLink(
        changeView(
          {
            ...base,
            kind: 'document.added',
            subjectId: 'd1',
            document: { name: 'Vuokrasopimus', kind: 'lease' },
          },
          'a',
        ),
        'flat',
      ),
    ).toEqual({
      to: '/properties/$propertyId/documents/$documentId',
      params: { propertyId: 'flat', documentId: 'd1' },
    })
    expect(
      changeLink(
        changeView(
          {
            ...base,
            kind: 'usage_charge.added',
            subjectId: 'u1',
            usageCharge: { kind: 'water', description: null },
          },
          'a',
        ),
        'flat',
      ),
    ).toEqual({
      to: '/properties/$propertyId/usage-charges/$usageChargeId',
      params: { propertyId: 'flat', usageChargeId: 'u1' },
    })
  })

  test('a deposit return deleted since has no link, though its tenancy stays', () => {
    for (const kind of [
      'deposit.return_recorded',
      'deposit.return_deleted',
    ] as const) {
      expect(
        changeLink(
          changeView(
            {
              ...base,
              kind,
              subjectId: 't1',
              tenancy: {
                tenants: [tenantNamed('Aino Koski')],
                depositReturned: false,
              },
            },
            'a',
          ),
          'flat',
        ),
      ).toBeNull()
    }
  })

  test('a deleted tenancy, document or usage charge has no link', () => {
    for (const kind of [
      'tenancy.removed',
      'deposit.return_deleted',
      'document.deleted',
      'usage_charge.removed',
    ] as const) {
      expect(
        changeLink(changeView({ ...base, kind, subjectId: 'x' }, 'a'), 'flat'),
      ).toBeNull()
    }
  })

  test("the flat's own pages need no subject, and a flat change links nowhere", () => {
    const link = (kind: string) =>
      changeLink(changeView({ ...base, kind, subjectId: null }, 'a'), 'flat')

    expect(link('recurring_amount.set')?.to).toBe(
      '/properties/$propertyId/amounts',
    )
    expect(link('ownership.changed')?.to).toBe(
      '/properties/$propertyId/sharing',
    )
    expect(link('sharing.property_left')?.to).toBe(
      '/properties/$propertyId/sharing',
    )
    expect(link('property.updated')).toBeNull()
  })

  test('a kind of a later version reads as unknown and has no link', () => {
    const view = changeView({ ...base, kind: 'future.thing' }, 'a')

    expect(view.kind).toBeNull()
    expect(changeLink(view, 'flat')).toBeNull()
    // From a newer server, to a page opened before the deploy.
    const newer = { ...view, kind: 'future.thing' as ChangeKind }
    expect(changeLink(newer, 'flat')).toBeNull()
  })
})
