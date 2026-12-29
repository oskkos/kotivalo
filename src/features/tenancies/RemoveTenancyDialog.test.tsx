import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { removeTenancy } from './functions'
import { RemoveTenancyDialog } from './RemoveTenancyDialog'
import type { Tenancy } from './tenancy.repository.server'

// The tests' language is English, so the dialog is in English.

vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('./functions', () => ({ removeTenancy: vi.fn() }))
const remove = vi.mocked(removeTenancy)

afterEach(() => {
  vi.clearAllMocks()
})

const pekka: Tenancy = {
  id: 't1',
  propertyId: 'flat',
  tenantName: 'Pekka Virtanen',
  tenantPhone: null,
  tenantEmail: null,
  tenants: [
    { firstName: 'Pekka', lastName: 'Virtanen', phone: null, email: null },
  ],
  contractType: 'open_ended',
  contractMade: '2023-05-15',
  validFrom: '2023-06-01',
  validTo: '2025-02-28',
  termEnd: null,
  dueDay: 5,
  noticeGivenBy: 'tenant',
  noticeDate: '2025-01-20',
  deposit: null,
}

function setup(tenancy: Tenancy) {
  const user = userEvent.setup()
  const onDone = vi.fn(() => Promise.resolve())
  render(
    <RemoveTenancyDialog
      propertyId="flat"
      tenancy={tenancy}
      today="2026-11-22"
      open
      onClose={vi.fn()}
      onDone={onDone}
    />,
  )
  return { user, onDone }
}

describe('Removing a tenancy added by mistake', () => {
  test('a tenancy to come names the tenant and the dates, and what goes', () => {
    setup({ ...pekka, validFrom: '2027-01-01', validTo: null })
    expect(
      screen.getByText(/Pekka Virtanen.*is removed permanently/),
    ).toHaveTextContent(/occupants and fees/)
    expect(screen.getByText(/leases stay with the flat/)).toBeInTheDocument()
    expect(screen.queryByText(/really ended/)).not.toBeInTheDocument()
  })

  test('a tenancy that has started says to end one that really ended', () => {
    setup(pekka)
    expect(screen.getByText(/Pekka Virtanen/)).toHaveTextContent(
      '01/06/2023–28/02/2025',
    )
    expect(screen.getByText(/really ended, end it instead/)).toBeVisible()
  })

  test('a refusal shows its reason in the dialog', async () => {
    remove.mockResolvedValue({
      ok: false,
      reason: 'tenancy_remove_has_deposit_return',
    })
    const { user, onDone } = setup(pekka)
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(
      await screen.findByText('The tenancy has a deposit return'),
    ).toBeVisible()
    expect(onDone).not.toHaveBeenCalled()
  })

  test('a removal hands over', async () => {
    remove.mockResolvedValue({ ok: true })
    const { user, onDone } = setup(pekka)
    await user.click(screen.getByRole('button', { name: 'Remove' }))
    expect(remove).toHaveBeenCalledWith({
      data: { propertyId: 'flat', tenancyId: 't1' },
    })
    expect(onDone).toHaveBeenCalledOnce()
  })
})
