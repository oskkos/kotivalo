import { expect, test, type Browser, type Page } from '@playwright/test'
import {
  deleteAccount,
  openDeleteAccount,
  requestDeletionCode,
} from './support/account-deletion'
import { checkAccessibility } from './support/axe'
import { setPlusOf } from './support/plus'
import { addFlat, card, kuusikuja } from './support/flats'
import { coOwned, invite, openSharing, accepted } from './support/sharing'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'
import { logEntry } from './support/transactions'

// The tests' language is English, so the app is in English.

const mantytie = {
  streetAddress: 'Mäntytie 9 A 2',
  postcode: '33200',
  city: 'Tampere',
  rooms: '2',
  floorArea: '48,5',
  ownedSince: '12/06/2022',
}

/** The email address of the page's signed-in user, from the account page. */
async function addressOf(page: Page) {
  await page.goto('/account')
  await waitForHydration(page)
  const text = await page
    .getByText(/@example\.com$/)
    .first()
    .textContent()
  return text ?? ''
}

/** Annika (the page) and Jussi co-own Kuusikuja; returns Annika's address. */
async function coOwnedWithAddress(page: Page, browser: Browser) {
  const shared = await coOwned(page, browser)
  return { ...shared, email: await addressOf(page) }
}

test.describe("Deleting one's account", () => {
  test('The page lists the flats that go and the flats that stay', async ({
    page,
    browser,
  }) => {
    const { jussi } = await coOwned(page, browser)
    // A second flat of her own: with Plus, past the free version's limit.
    await setPlusOf(page)
    await addFlat(page, mantytie)

    await openDeleteAccount(page)

    const goes = page.getByRole('region', {
      name: 'These flats will be deleted',
    })
    await expect(goes).toContainText('Mäntytie 9 A 2')
    const stays = page.getByRole('region', {
      name: 'These flats stay with other people',
    })
    await expect(stays).toContainText('Kuusikuja 3 B 12')
    await expect(stays).toContainText('Deleted user')
    await checkAccessibility(page, test.info(), 'delete account')
    await jussi.close()
  })

  test('A user without flats', async ({ page }) => {
    await signIn(page, uniqueEmail('ilman'), 'Annika')

    await openDeleteAccount(page)

    await expect(page.getByRole('region')).toHaveCount(0)
    await expect(
      page.getByRole('button', { name: 'Send confirmation code' }),
    ).toBeVisible()
  })

  test('Cancelling keeps the account', async ({ page }) => {
    await signIn(page, uniqueEmail('peru'), 'Annika')
    await page.goto('/account')
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Delete account' }).click()
    await expect(page).toHaveURL('/account/delete')

    await page.getByRole('button', { name: 'Cancel' }).click()

    await expect(page).toHaveURL('/account')
    await expect(page.getByText('Annika', { exact: true })).toBeVisible()
  })

  test('The deletion page needs a signed-in user', async ({ page }) => {
    await page.goto('/account/delete')

    await expect(page).toHaveURL('/sign-in')
  })
})

test.describe('Confirming the account deletion with an emailed code', () => {
  test('Deleting with the emailed code', async ({ page }) => {
    const email = uniqueEmail('poisto')
    await signIn(page, email, 'Annika')

    await deleteAccount(page, email)

    await expect(page.getByText('Your account has been deleted.')).toBeVisible()
    await page.goto('/')
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('link', { name: 'Sign in' })).toBeVisible()
    await page.goto('/account')
    await expect(page).toHaveURL('/sign-in')
  })

  test('A wrong code deletes nothing', async ({ page }) => {
    const email = uniqueEmail('vaara')
    await signIn(page, email, 'Annika')
    await openDeleteAccount(page)
    const code = await requestDeletionCode(page, email)
    await page
      .getByLabel('Confirmation code')
      .fill(code === '000000' ? '111111' : '000000')

    await page
      .getByRole('button', { name: 'Delete account permanently' })
      .click()

    await expect(page.getByText('That code is wrong.')).toBeVisible()
    await expect(page).toHaveURL('/account/delete')
    // A visitor would be sent to /sign-in from here.
    await page.goto('/account')
    await expect(page).toHaveURL('/account')
    await expect(page.getByText(email)).toBeVisible()
  })
})

test.describe('Flats nobody else has owned go with the account', () => {
  test('A flat nobody else owned is deleted with its files', async ({
    page,
    browser,
  }) => {
    const { jussi } = await accepted(page, browser)
    const email = await addressOf(page)

    await deleteAccount(page, email)

    await jussi.reload()
    await waitForHydration(jussi)
    await expect(card(jussi, kuusikuja.streetAddress)).toHaveCount(0)
    await jussi.close()
  })

  test('A co-owned flat stays', async ({ page, browser }) => {
    const { email, jussi } = await coOwnedWithAddress(page, browser)

    await deleteAccount(page, email)

    await jussi.reload()
    await waitForHydration(jussi)
    await expect(card(jussi, kuusikuja.streetAddress)).toBeVisible()
    await jussi.close()
  })
})

test.describe('The deleted account is anonymised', () => {
  test('Every device is signed out', async ({ page, browser }) => {
    const email = uniqueEmail('laitteet')
    await signIn(page, email, 'Annika')
    const other = await browser.newPage()
    await signIn(other, email)

    await deleteAccount(page, email)

    await other.goto('/account')
    await expect(other).toHaveURL('/sign-in')
    await other.close()
  })

  test('The same address starts a new account', async ({ page, browser }) => {
    const { id, email, jussi } = await coOwnedWithAddress(page, browser)
    await deleteAccount(page, email)

    const again = await browser.newPage()
    await signIn(again, email, 'Annika')

    await expect(
      again.getByRole('heading', { name: /No flats yet|Add your first flat/i }),
    ).toBeVisible()
    await openSharing(jussi, id)
    await expect(jussi.getByText('Deleted user 50%').first()).toBeVisible()
    await again.close()
    await jussi.close()
  })

  test('Invitations go with the account', async ({ page, browser }) => {
    const { id, email, jussi } = await coOwnedWithAddress(page, browser)
    await openSharing(page, id)
    const liisa = uniqueEmail('liisa')
    await invite(page, liisa)
    await expect(page.getByText(liisa)).toBeVisible()
    await deleteAccount(page, email)

    const invitee = await browser.newPage()
    await signIn(invitee, liisa, 'Liisa')

    await expect(
      invitee.getByRole('list', { name: 'Invitations' }),
    ).toHaveCount(0)
    await invitee.close()
    await jussi.close()
  })
})

test.describe('A deleted user appears as Poistettu käyttäjä', () => {
  test('The ownership history shows the deleted user', async ({
    page,
    browser,
  }) => {
    const { id, email, jussi } = await coOwnedWithAddress(page, browser)
    await deleteAccount(page, email)

    await openSharing(jussi, id)

    await expect(jussi.getByText('Deleted user 50%').first()).toBeVisible()
    await expect(jussi.getByText('You 50%').first()).toBeVisible()
    await jussi.close()
  })

  test('An entry shows the deleted user as its author', async ({
    page,
    browser,
  }) => {
    const { id, email, jussi } = await coOwnedWithAddress(page, browser)
    await logEntry(page, id, {
      category: 'Annual repair',
      amount: '145,50',
      date: '12/11/2026',
    })
    await deleteAccount(page, email)

    await jussi.goto(`/properties/${id}/transactions?year=2026`)
    await waitForHydration(jussi)
    await jussi.getByRole('listitem').getByRole('link').click()

    await expect(jussi.getByText(/^Deleted user, /)).toBeVisible()
    await jussi.close()
  })

  test("A co-owner takes over the deleted user's share", async ({
    page,
    browser,
  }) => {
    const { id, email, jussi } = await coOwnedWithAddress(page, browser)
    await deleteAccount(page, email)
    await openSharing(jussi, id)

    await jussi.getByRole('button', { name: 'Change ownership' }).click()
    await jussi.getByRole('button', { name: 'Equal shares' }).click()
    await jussi.getByRole('textbox', { name: 'From' }).fill('01/12/2026')
    await jussi.getByRole('combobox', { name: 'Reason' }).click()
    await jussi.getByRole('option', { name: 'Other' }).click()
    await jussi.getByRole('button', { name: 'Save ownership change' }).click()

    await expect(jussi.getByText('From 01/12/2026')).toBeVisible()
    await expect(jussi.getByText('You 100%').first()).toBeVisible()
    await expect(jussi.getByText('Deleted user 50%').first()).toBeVisible()
    await jussi.close()
  })
})
