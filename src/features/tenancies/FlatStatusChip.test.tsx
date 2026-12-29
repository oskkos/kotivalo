import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { FlatStatusChip } from './FlatStatusChip'
import { tenantNamed } from '#/test/tenants'

// The tests' language is English, so the chip is in English.

describe('flat status chip', () => {
  test('a let flat shows its tenant', () => {
    render(
      <FlatStatusChip
        status={{
          kind: 'let',
          tenants: [tenantNamed('Aino Koski')],
          contractPending: false,
        }}
      />,
    )
    expect(screen.getByText('Let')).toBeVisible()
    expect(screen.getByText('Aino')).toBeVisible()
  })

  test('notice given shows the last day without the year', () => {
    render(
      <FlatStatusChip
        status={{
          kind: 'notice_given',
          tenants: [tenantNamed('Aino Koski')],
          on: '2026-12-31',
          contractPending: false,
        }}
      />,
    )
    expect(screen.getByText('Notice given · ends 31/12')).toBeVisible()
  })

  test('a vacant flat, with and without a tenant to come', () => {
    const { unmount } = render(
      <FlatStatusChip
        status={{ kind: 'vacant', nextStart: null, contractPending: false }}
      />,
    )
    expect(screen.getByText('Vacant')).toBeVisible()
    unmount()
    render(
      <FlatStatusChip
        status={{
          kind: 'vacant',
          nextStart: '2027-01-01',
          contractPending: false,
        }}
      />,
    )
    expect(screen.getByText('Vacant · new tenant from 01/01')).toBeVisible()
  })
})

describe('Listing flats', () => {
  test('The card shows a contract not made', () => {
    render(
      <FlatStatusChip
        status={{
          kind: 'vacant',
          nextStart: '2027-02-01',
          contractPending: true,
        }}
      />,
    )
    expect(screen.getByText('Vacant · new tenant from 01/02')).toBeVisible()
    expect(screen.getByText('Contract not made')).toBeVisible()
  })

  test("A next tenancy's contract not made isn't on a let flat's card", () => {
    render(
      <FlatStatusChip
        status={{
          kind: 'let',
          tenants: [tenantNamed('Aino Koski')],
          contractPending: false,
        }}
      />,
    )
    expect(screen.queryByText('Contract not made')).toBeNull()
  })
})

describe("How a tenancy's tenants are named", () => {
  const let_ = (...names: string[]) => ({
    kind: 'let' as const,
    tenants: names.map((name) => tenantNamed(name)),
    contractPending: false,
  })

  test('A couple on the flats list', () => {
    render(<FlatStatusChip status={let_('Aino Koski', 'Mikko Lehtinen')} />)
    expect(screen.getByText('Aino and Mikko')).toBeVisible()
  })

  test('Two tenants with the same first name', () => {
    render(<FlatStatusChip status={let_('Matti Koski', 'Matti Laine')} />)
    expect(screen.getByText('Matti Koski and Matti Laine')).toBeVisible()
  })

  test('A tenant without a last name', () => {
    render(<FlatStatusChip status={let_('Aino')} />)
    expect(screen.getByText('Aino')).toBeVisible()
  })
})
