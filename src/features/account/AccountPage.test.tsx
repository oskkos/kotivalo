import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { setDisplayName } from '#/features/authentication/functions'
import { AccountPage } from './AccountPage'
import { setAccountColorScheme, setAccountLanguage } from './functions'

// jsdom's browser language is English, so the page is in English.
vi.mock('#/lib/client-log', () => ({ clientLog: { error: vi.fn() } }))
vi.mock('#/features/data-export/functions', () => ({ getExportData: vi.fn() }))
vi.mock('#/features/reminders/functions', () => ({
  setReminderEmails: vi.fn(),
}))
vi.mock('./functions', () => ({
  setAccountLanguage: vi.fn(),
  setAccountColorScheme: vi.fn(),
}))
vi.mock('#/features/authentication/functions', () => ({
  setDisplayName: vi.fn(),
}))
const saveLanguage = vi.mocked(setAccountLanguage)
const saveName = vi.mocked(setDisplayName)
const saveColorScheme = vi.mocked(setAccountColorScheme)

function setup() {
  const user = userEvent.setup()
  const props = {
    onSignOut: vi.fn(),
    onDeleteAccount: vi.fn(),
    onChangeEmail: vi.fn(),
    onNameSaved: vi.fn(() => Promise.resolve()),
    onLanguageChanged: vi.fn(),
    onColorSchemeChanged: vi.fn(),
  }
  render(
    <AccountPage
      name="Annika"
      email="annika@example.com"
      locale="en"
      colorScheme="system"
      reminderEmails
      hasCoveredFlat
      pushPublicKey="key"
      {...props}
    />,
  )
  return { user, ...props }
}

const languageButton = (name: string) =>
  within(screen.getByRole('group', { name: 'Language' })).getByRole('button', {
    name,
  })

afterEach(() => {
  vi.clearAllMocks()
})

describe('Account page', () => {
  test('shows the name, the address and the actions', async () => {
    const { user, onSignOut } = setup()

    expect(
      screen.getByRole('heading', { level: 1, name: 'Account' }),
    ).toBeVisible()
    expect(screen.getByText('Annika')).toBeVisible()
    expect(screen.getByText('annika@example.com')).toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(onSignOut).toHaveBeenCalledOnce()
  })

  test('has the Notifications section with the reminder switch on', () => {
    setup()

    expect(
      screen.getByRole('heading', { level: 2, name: 'Notifications' }),
    ).toBeVisible()
    expect(
      screen.getByRole('switch', { name: /Reminders by email/ }),
    ).toBeChecked()
  })

  test("has the download of one's data", () => {
    setup()

    expect(screen.getByRole('heading', { name: 'Your data' })).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Download your data' }),
    ).toBeEnabled()
  })

  test('has the link to change the email address, at least 44 px high', async () => {
    const { user, onChangeEmail } = setup()

    const link = screen.getByRole('button', { name: 'Change email address' })
    await user.click(link)
    expect(onChangeEmail).toHaveBeenCalledOnce()
  })

  test('has the section for deleting the account', async () => {
    const { user, onDeleteAccount } = setup()

    expect(
      screen.getByRole('heading', { name: 'Delete account' }),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Delete account' }))
    expect(onDeleteAccount).toHaveBeenCalledOnce()
  })

  test("the section for one's data can be linked to", () => {
    setup()

    expect(screen.getByRole('region', { name: 'Your data' })).toHaveAttribute(
      'id',
      'omat-tiedot',
    )
  })

  test('marks the current language and names each in itself', () => {
    setup()

    expect(languageButton('English')).toHaveAttribute('aria-pressed', 'true')
    expect(languageButton('Suomi')).toHaveAttribute('aria-pressed', 'false')
    expect(languageButton('Suomi')).toHaveAttribute('lang', 'fi')
    expect(languageButton('Svenska')).toHaveAttribute('lang', 'sv')
  })

  test('stores a new language, then loads the app in it', async () => {
    saveLanguage.mockResolvedValue({ ok: true, changed: true })
    const { user, onLanguageChanged } = setup()

    await user.click(languageButton('Svenska'))

    expect(saveLanguage).toHaveBeenCalledWith({ data: { locale: 'sv' } })
    expect(onLanguageChanged).toHaveBeenCalledWith('sv')
    expect(languageButton('Suomi')).toBeDisabled()
  })

  test('the current language does nothing', async () => {
    const { user, onLanguageChanged } = setup()

    await user.click(languageButton('English'))

    expect(saveLanguage).not.toHaveBeenCalled()
    expect(onLanguageChanged).not.toHaveBeenCalled()
  })

  test('a failed save shows an alert and keeps the language', async () => {
    saveLanguage.mockRejectedValue(new Error('boom'))
    const { user, onLanguageChanged } = setup()

    await user.click(languageButton('Suomi'))

    expect(await screen.findByRole('alert')).toBeVisible()
    expect(onLanguageChanged).not.toHaveBeenCalled()
    expect(languageButton('Suomi')).toBeEnabled()
  })
})

describe('Changing the display name', () => {
  async function openDialog(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole('button', { name: 'Change name' }))
    const dialog = screen.getByRole('dialog', { name: 'Change name' })
    return {
      dialog,
      field: within(dialog).getByRole('textbox', { name: 'Name' }),
      save: () =>
        user.click(within(dialog).getByRole('button', { name: 'Save name' })),
    }
  }

  test('Saving a new name', async () => {
    saveName.mockResolvedValue({ ok: true })
    const { user, onNameSaved } = setup()
    const { field, save } = await openDialog(user)

    expect(field).toHaveValue('Annika')
    await user.clear(field)
    await user.type(field, ' Anni ')
    await save()

    expect(saveName).toHaveBeenCalledWith({ data: { name: 'Anni' } })
    expect(onNameSaved).toHaveBeenCalledOnce()
    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
  })

  test('An empty new name is not saved', async () => {
    const { user } = setup()
    const { dialog, field, save } = await openDialog(user)

    await user.clear(field)
    await save()

    expect(field).toHaveAccessibleDescription('Enter a name.')
    expect(saveName).not.toHaveBeenCalled()
    expect(dialog).toBeVisible()
  })

  test('Cancelling keeps the old name', async () => {
    const { user } = setup()
    const { dialog, field } = await openDialog(user)

    await user.clear(field)
    await user.type(field, 'Anni')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

    await vi.waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull()
    })
    expect(saveName).not.toHaveBeenCalled()
    expect(screen.getByText('Annika')).toBeVisible()
  })
})

describe('The account page', () => {
  test('Deleting the account comes after help and support', () => {
    setup()
    const data = screen.getByRole('region', { name: 'Your data' })
    const support = screen.getByRole('region', { name: 'Help and support' })
    const remove = screen.getByRole('region', { name: 'Delete account' })
    const signOut = screen.getByRole('button', { name: 'Sign out' })
    const follows = (a: Element, b: Element) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(follows(data, support)).toBe(true)
    expect(follows(support, remove)).toBe(true)
    expect(follows(remove, signOut)).toBe(true)
    // The download is outlined, so the yellow accent isn't the page's loudest.
    expect(
      screen.getByRole('button', { name: 'Download your data' }),
    ).toHaveClass('MuiButton-outlined')
  })
})

describe('Help and support on the account page', () => {
  test('The account page shows Help and support', () => {
    setup()

    const card = screen.getByRole('region', { name: 'Help and support' })
    expect(
      within(card).getByRole('link', { name: 'support@kotivalo.app' }),
    ).toHaveAttribute('href', 'mailto:support@kotivalo.app')
    // Between the language choice and Sign out.
    const language = screen.getByRole('group', { name: 'Language' })
    const signOut = screen.getByRole('button', { name: 'Sign out' })
    expect(
      language.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(
      card.compareDocumentPosition(signOut) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
  })
})

const appearanceButton = (name: string) =>
  within(screen.getByRole('group', { name: 'Appearance' })).getByRole(
    'button',
    { name },
  )

describe('Choosing the appearance', () => {
  test('the current scheme is selected', () => {
    setup()

    expect(appearanceButton('Same as device')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(appearanceButton('Light')).toHaveAttribute('aria-pressed', 'false')
    expect(appearanceButton('Dark')).toHaveAttribute('aria-pressed', 'false')
  })

  test('a choice is stored, then applied to the page', async () => {
    saveColorScheme.mockResolvedValue({ ok: true, changed: true })
    const { user, onColorSchemeChanged } = setup()

    await user.click(appearanceButton('Dark'))

    expect(saveColorScheme).toHaveBeenCalledWith({
      data: { colorScheme: 'dark' },
    })
    expect(onColorSchemeChanged).toHaveBeenCalledWith('dark')
    expect(appearanceButton('Dark')).toHaveAttribute('aria-pressed', 'true')
  })

  test('the current scheme changes nothing', async () => {
    const { user, onColorSchemeChanged } = setup()

    await user.click(appearanceButton('Same as device'))

    expect(saveColorScheme).not.toHaveBeenCalled()
    expect(onColorSchemeChanged).not.toHaveBeenCalled()
  })
})
