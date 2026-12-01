import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { reasonText } from '#/lib/reasons'
import { DeleteAccountPage } from './DeleteAccountPage'
import { deleteOwnAccount, requestAccountDeletionCode } from './functions'

// jsdom's browser language is English, so the page is in English.
vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('./functions', () => ({
  requestAccountDeletionCode: vi.fn(),
  deleteOwnAccount: vi.fn(),
}))
const requestCode = vi.mocked(requestAccountDeletionCode)
const remove = vi.mocked(deleteOwnAccount)

function setup(
  lists: { deleted?: string[]; staying?: string[] } = {
    deleted: ['Mäntytie 9 A 2'],
    staying: ['Koivupolku 7 A 4', 'Kuusikuja 3 B 12'],
  },
) {
  const user = userEvent.setup()
  const onCancel = vi.fn()
  const onDeleted = vi.fn()
  render(
    <DeleteAccountPage
      email="annika@example.com"
      deleted={lists.deleted ?? []}
      staying={lists.staying ?? []}
      onCancel={onCancel}
      onDeleted={onDeleted}
    />,
  )
  return { user, onCancel, onDeleted }
}

async function toCodeStep(user: ReturnType<typeof userEvent.setup>) {
  requestCode.mockResolvedValue({ ok: true })
  await user.click(
    screen.getByRole('button', { name: 'Send confirmation code' }),
  )
  await screen.findByLabelText('Confirmation code')
}

afterEach(() => {
  vi.clearAllMocks()
})

describe('The page for deleting the account', () => {
  test('lists the flats that go and the flats that stay', () => {
    setup()

    expect(
      screen.getByRole('heading', { level: 1, name: 'Delete account' }),
    ).toBeVisible()
    const goes = screen.getByRole('region', {
      name: 'These flats will be deleted',
    })
    expect(within(goes).getByText('Mäntytie 9 A 2')).toBeVisible()
    const stays = screen.getByRole('region', {
      name: 'These flats stay with other people',
    })
    expect(
      within(stays)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Koivupolku 7 A 4', 'Kuusikuja 3 B 12'])
    expect(within(stays).getByText(/Deleted user/)).toBeVisible()
  })

  test('leaves out a list with no flats', () => {
    setup({ staying: ['Koivupolku 7 A 4'] })

    expect(
      screen.queryByRole('region', { name: 'These flats will be deleted' }),
    ).toBeNull()
    expect(
      screen.getByRole('region', {
        name: 'These flats stay with other people',
      }),
    ).toBeVisible()
  })

  test('a user without flats sees neither list and can request the code', () => {
    setup({})

    expect(screen.queryByRole('region')).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Send confirmation code' }),
    ).toBeEnabled()
  })

  test('suggests downloading the data and says backups keep it for 30 days', () => {
    setup()

    expect(screen.getByRole('link', { name: 'Your data' })).toHaveAttribute(
      'href',
      '/account#omat-tiedot',
    )
    expect(screen.getByText(/30 days/)).toBeVisible()
  })

  test('Cancel leaves without requesting a code', async () => {
    const { user, onCancel } = setup()

    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onCancel).toHaveBeenCalledOnce()
    expect(requestCode).not.toHaveBeenCalled()
  })

  test('requesting the code shows the code step with the address', async () => {
    const { user } = setup()

    await toCodeStep(user)

    expect(screen.getByText(/annika@example.com/)).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Delete account permanently' }),
    ).toBeDisabled()
  })

  test('a right code deletes the account and leaves the page', async () => {
    remove.mockResolvedValue({ ok: true })
    const { user, onDeleted } = setup()
    await toCodeStep(user)

    await user.type(screen.getByLabelText('Confirmation code'), '482913')
    await user.click(
      screen.getByRole('button', { name: 'Delete account permanently' }),
    )

    expect(remove).toHaveBeenCalledWith({ data: { code: '482913' } })
    expect(onDeleted).toHaveBeenCalledOnce()
  })

  test('a refused code is told under the field and nothing is left', async () => {
    remove.mockResolvedValue({ ok: false, reason: 'code_wrong' })
    const { user, onDeleted } = setup()
    await toCodeStep(user)

    await user.type(screen.getByLabelText('Confirmation code'), '000000')
    await user.click(
      screen.getByRole('button', { name: 'Delete account permanently' }),
    )

    expect(await screen.findByText(reasonText('code_wrong').text)).toBeVisible()
    expect(screen.getByLabelText('Confirmation code')).toBeInvalid()
    expect(onDeleted).not.toHaveBeenCalled()
  })

  test('an expired code is an alert, and a new one can be requested', async () => {
    remove.mockResolvedValue({ ok: false, reason: 'code_expired' })
    const { user } = setup()
    await toCodeStep(user)

    await user.type(screen.getByLabelText('Confirmation code'), '482913')
    await user.click(
      screen.getByRole('button', { name: 'Delete account permanently' }),
    )

    expect(await screen.findByRole('alert')).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Send a new code' }),
    ).toBeEnabled()
  })

  test('a refused code request is an alert and the page stays on the first step', async () => {
    requestCode.mockResolvedValue({ ok: false, reason: 'limit_reached' })
    const { user } = setup()

    await user.click(
      screen.getByRole('button', { name: 'Send confirmation code' }),
    )

    expect(await screen.findByRole('alert')).toBeVisible()
    expect(screen.queryByLabelText('Confirmation code')).toBeNull()
  })

  test('a lost connection is an alert, not a deletion', async () => {
    remove.mockRejectedValue(new TypeError('Failed to fetch'))
    const { user, onDeleted } = setup()
    await toCodeStep(user)

    await user.type(screen.getByLabelText('Confirmation code'), '482913')
    await user.click(
      screen.getByRole('button', { name: 'Delete account permanently' }),
    )

    expect(await screen.findByRole('alert')).toBeVisible()
    expect(onDeleted).not.toHaveBeenCalled()
  })
})
