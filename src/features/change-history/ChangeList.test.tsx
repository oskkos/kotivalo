import { render, screen, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, test, vi } from 'vitest'
import { ChangeList } from './ChangeList'
import type { ChangeKind } from './kinds'
import type { ChangeView } from './view'
import { tenantNamed } from '#/test/tenants'

// The tests' language is English. Links render as plain anchors; the
// router isn't under test here.
vi.mock('@tanstack/react-router', () => ({
  createLink:
    () =>
    ({ children, to }: { children: ReactNode; to: string }) => (
      <a href={to}>{children}</a>
    ),
}))

const base: ChangeView = {
  id: 'c1',
  kind: 'transaction.created',
  createdAt: new Date(Date.UTC(2027, 0, 15, 12, 30)),
  own: false,
  actorName: 'Jussi',
  details: null,
  subjectId: 'e1',
  paymentTenancyId: null,
}

const renderList = (...changes: ChangeView[]) =>
  render(<ChangeList changes={changes} propertyId="flat" />)

describe('How a change reads', () => {
  test('An added entry reads with its current details', () => {
    renderList({
      ...base,
      details: {
        type: 'entry',
        entryType: 'expense',
        category: 'annual_repair',
        amount: 12050,
      },
    })

    const item = screen.getByRole('listitem')
    expect(item).toHaveTextContent('Entry added')
    expect(item).toHaveTextContent('€120.50')
    expect(item).toHaveTextContent('Jussi · 15/01/2027, 14:30')
    expect(within(item).getByRole('link')).toHaveAttribute(
      'href',
      '/properties/$propertyId/transactions/$transactionId',
    )
  })

  test('A deleted entry shows only its kind', () => {
    renderList({ ...base, kind: 'transaction.deleted' })

    const item = screen.getByRole('listitem')
    expect(item).toHaveTextContent('Entry deleted')
    expect(item).toHaveTextContent('Jussi · 15/01/2027, 14:30')
    expect(within(item).queryByRole('link')).toBeNull()
  })

  test('Own changes are shown as You', () => {
    renderList({ ...base, own: true, actorName: 'Annika' })

    expect(screen.getByRole('listitem')).toHaveTextContent(
      'You · 15/01/2027, 14:30',
    )
  })

  test("A deleted account's change", () => {
    renderList({ ...base, actorName: null })

    expect(screen.getByRole('listitem')).toHaveTextContent(
      'Deleted user · 15/01/2027, 14:30',
    )
  })

  test('A rent payment opens its month, and a tenancy shows its tenant', () => {
    renderList(
      {
        ...base,
        id: 'c2',
        kind: 'rent_payment.recorded',
        details: { type: 'payment', month: '2027-01', amount: 89000 },
        paymentTenancyId: 't1',
      },
      {
        ...base,
        id: 'c3',
        kind: 'tenancy.ended',
        details: {
          type: 'tenancy',
          tenants: [tenantNamed('Aino Koski')],
          depositReturned: false,
        },
      },
    )

    const [payment, tenancy] = screen.getAllByRole('listitem')
    expect(payment).toHaveTextContent('Rent payment recorded')
    expect(payment).toHaveTextContent('January 2027')
    expect(payment).toHaveTextContent('€890.00')
    expect(within(payment).getByRole('link')).toHaveAttribute(
      'href',
      '/properties/$propertyId/rent/$tenancyId/$month',
    )
    expect(tenancy).toHaveTextContent('Tenancy ending saved')
    expect(tenancy).toHaveTextContent('Aino')
    expect(tenancy).not.toHaveTextContent('Koski')
  })

  test('A change of a tenancy with two tenants', () => {
    renderList({
      ...base,
      kind: 'tenancy.updated',
      details: {
        type: 'tenancy',
        tenants: [tenantNamed('Aino Koski'), tenantNamed('Mikko Lehtinen')],
        depositReturned: false,
      },
    })

    const item = screen.getByRole('listitem')
    expect(within(item).getByText('Aino and Mikko')).toBeVisible()
    expect(item).not.toHaveTextContent('Koski')
    expect(item).not.toHaveTextContent('Lehtinen')
  })

  test("A year's rent marked as paid reads with the year and opens it", () => {
    renderList(
      {
        ...base,
        id: 'c2',
        kind: 'rent_payment.year_recorded',
        details: { type: 'payment_year', year: 2014 },
      },
      { ...base, id: 'c3', kind: 'rent_payment.year_recorded' },
    )

    const [marked, deleted] = screen.getAllByRole('listitem')
    expect(marked).toHaveTextContent('Rents marked as paid')
    expect(marked).toHaveTextContent('2014')
    expect(marked).not.toHaveTextContent('€')
    expect(within(marked).getByRole('link')).toHaveAttribute(
      'href',
      '/properties/$propertyId/rent',
    )
    // The oldest payment is deleted: only the kind, the person and the time.
    expect(deleted).toHaveTextContent('Rents marked as paid')
    expect(deleted).toHaveTextContent('Jussi · 15/01/2027, 14:30')
    expect(within(deleted).queryByRole('link')).toBeNull()
  })

  test("a change of the flat's own details opens nothing", () => {
    renderList({ ...base, kind: 'property.updated', subjectId: null })

    expect(screen.getByRole('listitem')).toHaveTextContent(
      'Flat details edited',
    )
    expect(screen.queryByRole('link')).toBeNull()
  })

  test('a kind this version does not know is left out', () => {
    renderList({ ...base, kind: null })

    expect(screen.queryByRole('listitem')).toBeNull()
  })

  test('a kind of a newer server is left out of a page opened before the deploy', () => {
    renderList(
      { ...base, id: 'c2', kind: 'future.thing' as ChangeKind },
      { ...base, kind: 'transaction.deleted' },
    )

    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    expect(screen.getByRole('listitem')).toHaveTextContent('Entry deleted')
  })
})
