import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import { startPlusPurchase } from './functions'
import { sellerFrom } from '#/lib/seller'
import { PurchasePage } from './PurchasePage'

// The tests' language is English.
vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('./functions', () => ({ startPlusPurchase: vi.fn() }))
vi.mock('./SubscriptionHeader', () => ({ SubscriptionHeader: () => null }))

describe("The seller's details", () => {
  test("The seller's address and phone number are shown", () => {
    render(
      <PurchasePage
        onBack={vi.fn()}
        seller={{
          name: 'Oskari Kosonen',
          businessId: '3675431-4',
          address: 'Esimerkkikatu 1, 00100 Helsinki',
          phone: '+358 40 000 0000',
        }}
      />,
    )

    const seller = screen.getByRole('region', { name: 'Seller' })
    for (const part of [
      'Oskari Kosonen, Business ID 3675431-4',
      'Address: Esimerkkikatu 1, 00100 Helsinki',
      'Phone: +358 40 000 0000',
      'Email: support@kotivalo.app',
    ]) {
      expect(seller).toHaveTextContent(part)
    }
  })
})

describe('The purchase page', () => {
  test('the terms of sale and the liability for defects are above the button', () => {
    render(<PurchasePage onBack={vi.fn()} seller={sellerFrom({})} />)

    const link = screen.getByRole('link', {
      name: 'Terms of sale of Kotivalo Plus',
    })
    const liability = screen.getByText(/The statutory liability for defects/)
    const button = screen.getByRole('button', { name: 'Get Kotivalo Plus' })
    expect(link).toHaveAttribute('href', '/terms?from=%2Fplus#myyntiehdot')
    for (const part of [link, liability]) {
      expect(
        part.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
    }
  })

  test('the reason is tied to the checkbox for a screen reader', async () => {
    const user = userEvent.setup()
    render(<PurchasePage onBack={vi.fn()} seller={sellerFrom({})} />)
    const checkbox = screen.getByRole('checkbox', {
      name: 'I have read and accept the terms of use',
    })

    await user.click(screen.getByRole('button', { name: 'Get Kotivalo Plus' }))

    expect(startPlusPurchase).not.toHaveBeenCalled()
    expect(checkbox).toHaveAttribute('aria-invalid', 'true')
    expect(checkbox).toHaveAccessibleDescription(
      'Accept the terms of use before you subscribe.',
    )

    await user.click(checkbox)

    expect(checkbox).toHaveAttribute('aria-invalid', 'false')
    expect(screen.queryByRole('alert')).toBeNull()
  })
})
