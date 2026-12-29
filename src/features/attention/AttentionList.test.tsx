import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { AttentionList } from './AttentionList'
import { AttentionRow } from './AttentionRow'
import type { AttentionItem } from './items'
import { tenantNamed } from '#/test/tenants'

const navigate = vi.hoisted(() => vi.fn())

// Selecting an item navigates through the router.
vi.mock('@tanstack/react-router', () => ({
  useRouter: () => ({ navigate }),
}))

const charges = (id: string, streetAddress: string): AttentionItem => ({
  kind: 'charges_missing',
  propertyId: id,
  streetAddress,
})

const rent: AttentionItem = {
  kind: 'rent_unpaid',
  propertyId: 'kuusikuja',
  streetAddress: 'Kuusikuja 3 B 12',
  tenancyId: 't1',
  tenants: [tenantNamed('Aino Koski')],
  months: ['2026-12'],
  missing: 89000,
  dueDate: '2026-12-05',
}

const deposit: AttentionItem = {
  kind: 'deposit_return',
  propertyId: 'koivupolku',
  streetAddress: 'Koivupolku 7 A 4',
  tenancyId: 't2',
  tenants: [tenantNamed('Mikko Lehtinen')],
  lastRentDay: '2026-12-31',
  deadline: '2027-01-14',
}

// Six items: four flats without charges, the rent and the deposit.
const many = [
  deposit,
  rent,
  charges('a', 'Hallilantie 12 B 8'),
  charges('b', 'Koivupolku 9'),
  charges('c', 'Rantatie 15 C 21'),
  charges('d', 'Tammitie 2'),
]

// The tests' language is English.
beforeEach(() => {
  navigate.mockClear()
})

describe('The list of what needs attention', () => {
  test('lists the items one by one with their texts and pages', () => {
    render(<AttentionList items={[deposit, rent]} />)
    const links = screen.getAllByRole('link')
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/properties/koivupolku/tenancy/t2/deposit',
      '/properties/kuusikuja/rent/t1/2026-12',
    ])
    expect(links[0]).toHaveTextContent('Koivupolku 7 A 4')
    expect(links[0]).toHaveTextContent('Deposit not returned')
    expect(links[0]).toHaveTextContent('Mikko · deadline 14/01/2027')
    expect(links[1]).toHaveTextContent('Rent outstanding')
    expect(links[1]).toHaveTextContent('Aino · €890.00 missing (1 month)')
  })

  test('names the missing housing company details in a sentence', () => {
    render(
      <AttentionList
        items={[
          {
            kind: 'housing_details_missing',
            propertyId: 'kuusikuja',
            streetAddress: 'Kuusikuja 3 B 12',
            missing: ['name', 'business_id', 'apartment_number'],
          },
        ]}
      />,
    )
    expect(screen.getByRole('link')).toHaveTextContent(
      /Missing: housing company name, Business ID,? and apartment number/,
    )
  })

  test('names the months without a treatment', () => {
    render(
      <AttentionList
        items={[
          {
            kind: 'treatment_not_set',
            propertyId: 'kuusikuja',
            streetAddress: 'Kuusikuja 3 B 12',
            months: ['2026-01', '2026-02', '2026-05'],
          },
        ]}
      />,
    )
    const link = screen.getByRole('link')
    expect(link).toHaveTextContent('Financing charge treatment missing')
    expect(link).toHaveTextContent('January–February 2026 and May 2026')
    expect(link).toHaveAttribute(
      'href',
      '/properties/kuusikuja/amounts/treatment?from=2026-01-01',
    )
  })

  test('opens a page through the router, not a reload', () => {
    render(<AttentionList items={[rent]} />)
    fireEvent.click(screen.getByRole('link'))
    expect(navigate).toHaveBeenCalledWith({
      href: '/properties/kuusikuja/rent/t1/2026-12',
    })
  })

  test('groups a kind on several flats once there are many items, and opens the group in place', () => {
    render(<AttentionList items={many} />)
    const group = screen.getByRole('button', {
      name: 'No charges added · 4 flats',
    })
    expect(group).toHaveAttribute('aria-expanded', 'false')
    // The deposit and the rent stay rows of their own.
    expect(screen.getAllByRole('link')).toHaveLength(2)

    fireEvent.click(group)
    expect(group).toHaveAttribute('aria-expanded', 'true')
    const opened = screen.getAllByRole('link').map((link) => link.textContent)
    expect(opened).toHaveLength(6)
    expect(screen.getByRole('link', { name: /Tammitie 2/ })).toHaveAttribute(
      'href',
      '/properties/d/amounts',
    )

    fireEvent.click(group)
    expect(screen.getAllByRole('link')).toHaveLength(2)
  })
})

describe('The attention row', () => {
  test('counts the items, not the rows', () => {
    render(<AttentionRow items={many} />)
    expect(
      screen.getByRole('button', { name: '6\u00a0things need attention' }),
    ).toBeInTheDocument()
  })

  test('opens a dialog with the list, which closes without choosing', async () => {
    render(<AttentionRow items={[rent, deposit]} />)
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(
      screen.getByRole('button', { name: '2\u00a0things need attention' }),
    )
    const dialog = screen.getByRole('dialog', { name: 'Needs attention' })
    expect(within(dialog).getAllByRole('link')).toHaveLength(2)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
    expect(navigate).not.toHaveBeenCalled()
  })

  test('closes on selecting an item and opens its page', async () => {
    render(<AttentionRow items={[rent]} />)
    fireEvent.click(
      screen.getByRole('button', { name: '1\u00a0thing needs attention' }),
    )
    const dialog = screen.getByRole('dialog')
    fireEvent.click(within(dialog).getByRole('link'))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
    expect(navigate).toHaveBeenCalledWith({
      href: '/properties/kuusikuja/rent/t1/2026-12',
    })
  })
})
