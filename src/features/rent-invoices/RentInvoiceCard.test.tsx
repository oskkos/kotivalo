import { render, screen } from '@testing-library/react'
import { describe, expect, test, vi } from 'vitest'
import { RentInvoiceCard } from './RentInvoiceCard'
import type { RentInvoiceCard as CardView } from './rent-invoices.server'

// jsdom's browser language is English, so the card is in English.
const account = {
  iban: 'FI2112345600000785',
  holder: 'Annika Laine',
  reference: '482039152',
  rf: 'RF59482039152',
}

const card = (changes: Partial<CardView> = {}): CardView => ({
  tenancyId: 't1',
  covered: true,
  canEdit: true,
  canDownload: true,
  account,
  latest: null,
  ...changes,
})

function show(view: CardView, onDownload?: () => void) {
  render(
    <RentInvoiceCard card={view} onEdit={vi.fn()} onDownload={onDownload} />,
  )
}

describe('The rent invoice card on the tenancy page', () => {
  test('The card with an account', () => {
    show(card(), vi.fn())
    expect(screen.getByText('Annika Laine')).toBeVisible()
    expect(screen.getByText('FI21 1234 5600 0007 85')).toBeVisible()
    expect(screen.getByText('4820 39152')).toBeVisible()
    expect(screen.getByText('RF59 4820 3915 2')).toBeVisible()
    expect(screen.getByRole('button', { name: 'Edit' })).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Download invoice' }),
    ).toBeVisible()
  })

  test('The card without an account', () => {
    show(card({ account: null }), vi.fn())
    expect(
      screen.getByText('A rent invoice needs the account the rent is paid to.'),
    ).toBeVisible()
    expect(
      screen.getByRole('button', { name: "Add the payee's account" }),
    ).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Download invoice' }),
    ).toBeNull()
  })

  test("A member with recording rights downloads but doesn't edit", () => {
    show(card({ canEdit: false }), vi.fn())
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Download invoice' }),
    ).toBeVisible()
  })

  test('A member without recording rights only sees', () => {
    show(card({ canEdit: false, canDownload: false }), vi.fn())
    expect(screen.getByText('4820 39152')).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull()
    expect(
      screen.queryByRole('button', { name: 'Download invoice' }),
    ).toBeNull()
  })

  test('A member sees that an owner sets the account', () => {
    show(card({ account: null, canEdit: false, canDownload: false }))
    expect(
      screen.getByText('An owner adds the account the rent is paid to.'),
    ).toBeVisible()
  })

  test('A free user sees the Plus card', () => {
    show(
      card({
        covered: false,
        canEdit: false,
        canDownload: false,
        account: null,
      }),
    )
    expect(
      screen.getByText(
        'The reference number and the rent invoice come with Kotivalo Plus.',
      ),
    ).toBeVisible()
    expect(screen.queryByText('4820 39152')).toBeNull()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
