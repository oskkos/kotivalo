import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { setRentAccount } from './functions'
import { RentAccountDialog } from './RentAccountDialog'

// jsdom's browser language is English, so the dialog is in English.
vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('./functions', () => ({ setRentAccount: vi.fn() }))
const save = vi.mocked(setRentAccount)

function setup(start: Parameters<typeof RentAccountDialog>[0]['start'] = null) {
  const user = userEvent.setup()
  const onDone = vi.fn(() => Promise.resolve())
  render(
    <RentAccountDialog
      open
      propertyId="flat"
      tenancyId="t1"
      start={start}
      onClose={vi.fn()}
      onDone={onDone}
    />,
  )
  return { user, onDone }
}

const iban = () =>
  screen.getByRole('textbox', { name: 'Account number (IBAN)' })
const holder = () => screen.getByRole('textbox', { name: "Payee's name" })

beforeEach(() => {
  save.mockReset()
})

describe("Setting a tenancy's rent account", () => {
  test('The form starts empty without an account', () => {
    setup()
    expect(iban()).toHaveValue('')
    expect(holder()).toHaveValue('')
    expect(
      screen.queryByText("The details are from the flat's previous tenancy."),
    ).toBeNull()
  })

  test("A new tenancy starts from the flat's latest account", () => {
    setup({
      iban: 'FI2112345600000785',
      holder: 'Annika Laine',
      borrowed: true,
    })
    expect(iban()).toHaveValue('FI21 1234 5600 0007 85')
    expect(holder()).toHaveValue('Annika Laine')
    expect(
      screen.getByText("The details are from the flat's previous tenancy."),
    ).toBeVisible()
  })

  test('A mistyped IBAN is refused', async () => {
    const { user } = setup()
    await user.type(iban(), 'FI21 1234 5600 0007 86')
    await user.type(holder(), 'Annika Laine')
    await user.click(screen.getByRole('button', { name: 'Save account' }))
    expect(await screen.findByText(/Check the account number/)).toBeVisible()
    expect(save).not.toHaveBeenCalled()
  })

  test('A foreign IBAN is refused', async () => {
    const { user } = setup()
    await user.type(iban(), 'SE45 5000 0000 0583 9825 7466')
    await user.type(holder(), 'Annika Laine')
    await user.click(screen.getByRole('button', { name: 'Save account' }))
    expect(await screen.findByText(/Check the account number/)).toBeVisible()
    expect(save).not.toHaveBeenCalled()
  })

  test("an empty payee's name is refused", async () => {
    const { user } = setup()
    await user.type(iban(), 'FI21 1234 5600 0007 85')
    await user.click(screen.getByRole('button', { name: 'Save account' }))
    expect(await screen.findByText("Enter the payee's name.")).toBeVisible()
    expect(save).not.toHaveBeenCalled()
  })

  test('saves the account as typed', async () => {
    save.mockResolvedValue({ ok: true })
    const { user, onDone } = setup()
    await user.type(iban(), 'fi21 1234 5600 0007 85')
    await user.type(holder(), 'Annika Laine')
    await user.click(screen.getByRole('button', { name: 'Save account' }))
    await waitFor(() => {
      expect(onDone).toHaveBeenCalled()
    })
    expect(save).toHaveBeenCalledWith({
      data: {
        propertyId: 'flat',
        tenancyId: 't1',
        iban: 'fi21 1234 5600 0007 85',
        holder: 'Annika Laine',
      },
    })
  })

  test("a server's refusal shows as an alert", async () => {
    save.mockResolvedValue({ ok: false, reason: 'sharing_owner_only' })
    const { user } = setup()
    await user.type(iban(), 'FI21 1234 5600 0007 85')
    await user.type(holder(), 'Annika Laine')
    await user.click(screen.getByRole('button', { name: 'Save account' }))
    expect(await screen.findByRole('alert')).toBeVisible()
  })
})
