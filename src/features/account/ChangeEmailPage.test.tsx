import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { reasonText } from '#/lib/reasons'
import { ChangeEmailPage } from './ChangeEmailPage'
import {
  changeOwnEmail,
  checkEmailChangeCurrentCode,
  requestEmailChangeCurrentCode,
  requestEmailChangeNewCode,
} from './functions'

// jsdom's browser language is English, so the page is in English.
vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('#/lib/push', () => ({
  currentSubscription: vi.fn(() => Promise.resolve(undefined)),
}))
vi.mock('./functions', () => ({
  requestEmailChangeCurrentCode: vi.fn(),
  checkEmailChangeCurrentCode: vi.fn(),
  requestEmailChangeNewCode: vi.fn(),
  changeOwnEmail: vi.fn(),
}))
const requestCurrent = vi.mocked(requestEmailChangeCurrentCode)
const checkCurrent = vi.mocked(checkEmailChangeCurrentCode)
const requestNew = vi.mocked(requestEmailChangeNewCode)
const change = vi.mocked(changeOwnEmail)

function setup(pendingInvitations = 0) {
  const user = userEvent.setup()
  const onCancel = vi.fn()
  const onChanged = vi.fn()
  render(
    <ChangeEmailPage
      email="annika@example.com"
      pendingInvitations={pendingInvitations}
      onCancel={onCancel}
      onChanged={onChanged}
    />,
  )
  return { user, onCancel, onChanged }
}

type User = ReturnType<typeof userEvent.setup>

async function toCurrentCode(user: User) {
  requestCurrent.mockResolvedValue({ ok: true })
  await user.click(
    screen.getByRole('button', { name: 'Send confirmation code' }),
  )
  await screen.findByLabelText('Code for the current address')
}

async function toAddress(user: User) {
  await toCurrentCode(user)
  checkCurrent.mockResolvedValue({ ok: true })
  await user.type(
    screen.getByLabelText('Code for the current address'),
    '482913',
  )
  await user.click(screen.getByRole('button', { name: 'Continue' }))
  await screen.findByLabelText('New email address')
}

async function toNewCode(user: User, address = 'annika.uusi@example.com') {
  await toAddress(user)
  requestNew.mockResolvedValue({ ok: true })
  await user.type(screen.getByLabelText('New email address'), address)
  await user.click(
    screen.getByRole('button', { name: 'Send a code to the new address' }),
  )
  await screen.findByLabelText('Code for the new address')
}

afterEach(() => {
  vi.clearAllMocks()
})

describe('The page for changing the email address', () => {
  test('says what happens to other devices and where to write when the mailbox is lost', () => {
    setup()

    expect(
      screen.getByRole('heading', { level: 1, name: 'Change email address' }),
    ).toBeVisible()
    expect(screen.getByText(/annika@example.com/)).toBeVisible()
    expect(screen.getByText(/other devices are signed out/)).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'support@kotivalo.app' }),
    ).toHaveAttribute('href', 'mailto:support@kotivalo.app')
  })

  test('mentions pending invitations only when there are some', () => {
    setup(2)

    expect(screen.getByText(/2 pending invitations/)).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'Open the flats list' }),
    ).toHaveAttribute('href', '/')
  })

  test('says nothing about invitations without any', () => {
    setup()

    expect(screen.queryByText(/pending invitation/)).toBeNull()
  })

  test('Cancel leaves without sending a code', async () => {
    const { user, onCancel } = setup()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onCancel).toHaveBeenCalledOnce()
    expect(requestCurrent).not.toHaveBeenCalled()
  })

  test('A wrong current code stops the change', async () => {
    const { user } = setup()
    await toCurrentCode(user)
    checkCurrent.mockResolvedValue({
      ok: false,
      code: 'current',
      reason: 'code_wrong',
    })

    await user.type(
      screen.getByLabelText('Code for the current address'),
      '000000',
    )
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByText(reasonText('code_wrong').text)).toBeVisible()
    expect(screen.queryByLabelText('New email address')).toBeNull()
  })

  test('a refused request for the first code is an alert on the first step', async () => {
    requestCurrent.mockResolvedValue({
      ok: false,
      code: 'current',
      reason: 'limit_reached',
    })
    const { user } = setup()

    await user.click(
      screen.getByRole('button', { name: 'Send confirmation code' }),
    )

    expect(await screen.findByRole('alert')).toBeVisible()
    expect(screen.queryByLabelText('Code for the current address')).toBeNull()
  })

  test('a malformed address is told under the field without a request', async () => {
    const { user } = setup()
    await toAddress(user)

    await user.type(screen.getByLabelText('New email address'), 'annika@')
    await user.click(
      screen.getByRole('button', { name: 'Send a code to the new address' }),
    )

    expect(
      await screen.findByText(reasonText('email_invalid').text),
    ).toBeVisible()
    expect(requestNew).not.toHaveBeenCalled()
  })

  test("the current address is told under the field as one that's already in use", async () => {
    const { user } = setup()
    await toAddress(user)
    requestNew.mockResolvedValue({
      ok: false,
      code: 'new',
      reason: 'email_unchanged',
    })

    await user.type(
      screen.getByLabelText('New email address'),
      'annika@example.com',
    )
    await user.click(
      screen.getByRole('button', { name: 'Send a code to the new address' }),
    )

    expect(
      await screen.findByText(reasonText('email_unchanged').text),
    ).toBeVisible()
    expect(screen.queryByLabelText('Code for the new address')).toBeNull()
  })

  test('the new address, then its code, changes the address and leaves', async () => {
    change.mockResolvedValue({ ok: true })
    const { user, onChanged } = setup()
    await toNewCode(user)

    expect(requestNew).toHaveBeenCalledWith({
      data: {
        currentCode: '482913',
        newEmail: 'annika.uusi@example.com',
      },
    })
    await user.type(screen.getByLabelText('Code for the new address'), '135790')
    await user.click(screen.getByRole('button', { name: 'Change address' }))

    expect(change).toHaveBeenCalledWith({
      data: {
        currentCode: '482913',
        newEmail: 'annika.uusi@example.com',
        newCode: '135790',
      },
    })
    expect(onChanged).toHaveBeenCalledOnce()
  })

  test('a wrong new code is told under the field', async () => {
    change.mockResolvedValue({ ok: false, code: 'new', reason: 'code_wrong' })
    const { user, onChanged } = setup()
    await toNewCode(user)

    await user.type(screen.getByLabelText('Code for the new address'), '000000')
    await user.click(screen.getByRole('button', { name: 'Change address' }))

    expect(await screen.findByText(reasonText('code_wrong').text)).toBeVisible()
    expect(onChanged).not.toHaveBeenCalled()
  })

  test('an address that has an account is an alert that tells how to free it', async () => {
    change.mockResolvedValue({
      ok: false,
      code: 'new',
      reason: 'email_in_use',
    })
    const { user } = setup()
    await toNewCode(user, 'jussi@example.com')

    await user.type(screen.getByLabelText('Code for the new address'), '135790')
    await user.click(screen.getByRole('button', { name: 'Change address' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /deleting that account/,
    )
  })

  test('going back keeps the typed address for a correction', async () => {
    const { user } = setup()
    await toNewCode(user, 'annika.usi@example.com')

    await user.click(
      screen.getByRole('button', { name: 'Correct the address' }),
    )

    expect(screen.getByLabelText('New email address')).toHaveValue(
      'annika.usi@example.com',
    )
  })

  test('the current code expiring returns to the first step with the typed address kept', async () => {
    change.mockResolvedValue({
      ok: false,
      code: 'current',
      reason: 'code_expired',
    })
    const { user } = setup()
    await toNewCode(user)

    await user.type(screen.getByLabelText('Code for the new address'), '135790')
    await user.click(screen.getByRole('button', { name: 'Change address' }))

    expect(
      await screen.findByRole('button', { name: 'Send confirmation code' }),
    ).toBeVisible()
    expect(screen.getByRole('alert')).toBeVisible()

    requestCurrent.mockResolvedValue({ ok: true })
    await user.click(
      screen.getByRole('button', { name: 'Send confirmation code' }),
    )
    await screen.findByLabelText('Code for the current address')
    checkCurrent.mockResolvedValue({ ok: true })
    await user.type(
      screen.getByLabelText('Code for the current address'),
      '482913',
    )
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByLabelText('New email address')).toHaveValue(
      'annika.uusi@example.com',
    )
  })

  test('a current code replaced in another tab returns to the first step with an alert', async () => {
    change.mockResolvedValue({
      ok: false,
      code: 'current',
      reason: 'code_wrong',
    })
    const { user } = setup()
    await toNewCode(user)

    await user.type(screen.getByLabelText('Code for the new address'), '135790')
    await user.click(screen.getByRole('button', { name: 'Change address' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      reasonText('code_expired').text,
    )
    expect(
      screen.getByRole('button', { name: 'Send confirmation code' }),
    ).toBeVisible()
  })

  test('a lost connection is an alert, not a change', async () => {
    change.mockRejectedValue(new TypeError('Failed to fetch'))
    const { user, onChanged } = setup()
    await toNewCode(user)

    await user.type(screen.getByLabelText('Code for the new address'), '135790')
    await user.click(screen.getByRole('button', { name: 'Change address' }))

    expect(await screen.findByRole('alert')).toBeVisible()
    expect(onChanged).not.toHaveBeenCalled()
  })
})
