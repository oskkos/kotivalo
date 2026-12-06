import { describe, expect, test } from 'vitest'
import { flatActions, type FlatActionsInput } from './flat-actions'

const base: FlatActionsInput = {
  propertyId: 'p1',
  owner: true,
  canRecord: true,
  canEndTenancyId: 't1',
  archived: false,
}

const ids = (input: FlatActionsInput, group?: string) =>
  flatActions(input)
    .filter((item) => group === undefined || item.group === group)
    .map((item) => item.id)

describe('flat actions', () => {
  test('an owner with a running tenancy sees every item in the menu order', () => {
    expect(ids(base)).toEqual([
      'edit',
      'end-tenancy',
      'add-tenant',
      'amounts',
      'rent',
      'transactions',
      'documents',
      'sharing',
      'archive',
      'delete',
    ])
    expect(ids(base, 'pages')).toEqual([
      'amounts',
      'rent',
      'transactions',
      'documents',
      'sharing',
    ])
    expect(ids(base, 'actions')).toEqual(['edit', 'end-tenancy', 'add-tenant'])
    expect(ids(base, 'danger')).toEqual(['archive', 'delete'])
    expect(
      flatActions(base).find((item) => item.id === 'end-tenancy'),
    ).toMatchObject({
      kind: 'link',
      to: '/properties/$propertyId/tenancy/$tenancyId/end',
      params: { propertyId: 'p1', tenancyId: 't1' },
    })
  })

  test('an owner of a vacant flat has no End tenancy', () => {
    expect(ids({ ...base, canEndTenancyId: null }, 'actions')).toEqual([
      'edit',
      'add-tenant',
    ])
  })

  test('a member sees the pages, Edit flat and Archive', () => {
    const member = { ...base, owner: false, canRecord: false }
    expect(ids(member, 'actions')).toEqual(['edit'])
    expect(ids(member, 'danger')).toEqual(['archive'])
    expect(ids(member, 'pages')).toHaveLength(5)
  })

  test('an owner of a read-only flat keeps the pages, sharing, archiving and deleting', () => {
    expect(ids({ ...base, canRecord: false })).toEqual([
      'edit',
      'amounts',
      'rent',
      'transactions',
      'documents',
      'sharing',
      'archive',
      'delete',
    ])
  })

  test('an archived flat offers Restore instead of Archive', () => {
    expect(ids({ ...base, archived: true }, 'danger')).toEqual([
      'restore',
      'delete',
    ])
    expect(
      flatActions({ ...base, archived: true }).find(
        (item) => item.id === 'restore',
      ),
    ).toMatchObject({ kind: 'action', action: 'restore' })
  })
})
