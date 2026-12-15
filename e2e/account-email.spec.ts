import { expect, test, type Page } from '@playwright/test'
import { deleteAccount } from './support/account-deletion'
import {
  changeEmail,
  confirmWithCurrentAddress,
  enterNewAddressCode,
  giveNewAddress,
  lastCodeTo,
  openChangeEmail,
} from './support/account-email'
import { checkAccessibility } from './support/axe'
import { addFlat, card, kuusikuja } from './support/flats'
import {
  invitationCard,
  invite,
  invited,
  openSharing,
  pending,
} from './support/sharing'
import { enterCode, inbox, signIn, uniqueEmail } from './support/sign-in'

// The browser's language is English, so the app is in English.

const wrongOf = (code: string) => (code === '000000' ? '111111' : '000000')

/** A new, named account; its address. */
async function signInAnnika(page: Page) {
  const email = uniqueEmail('annika')
  await signIn(page, email, 'Annika')
  return email
}

/** Annika with Kuusikuja, signed in with a new address. */
async function annikaWithFlat(page: Page) {
  const email = uniqueEmail('annika')
  await signIn(page, email, 'Annika')
  await addFlat(page, kuusikuja)
  return email
}

test.describe("Changing the account's email address", () => {
  test('Changing the address', async ({ page }, testInfo) => {
    const email = await annikaWithFlat(page)
    const newEmail = uniqueEmail('annika-uusi')

    await openChangeEmail(page)
    await checkAccessibility(page, testInfo, 'change email: introduction')
    await confirmWithCurrentAddress(page, email)
    await checkAccessibility(page, testInfo, 'change email: new address')
    await giveNewAddress(page, newEmail)
    await checkAccessibility(page, testInfo, 'change email: new code')
    await enterNewAddressCode(page, newEmail)

    await expect(page).toHaveURL('/account')
    await expect(page.getByText('The email address was changed.')).toBeVisible()
    await expect(page.getByText(newEmail)).toBeVisible()
    await page.goto('/')
    await expect(card(page, kuusikuja.streetAddress)).toBeVisible()
  })

  test('Signing in with the new address', async ({ page }) => {
    const email = await annikaWithFlat(page)
    const newEmail = uniqueEmail('annika-uusi')
    await changeEmail(page, email, newEmail)

    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page).toHaveURL('/sign-in')
    await signIn(page, newEmail)

    await expect(card(page, kuusikuja.streetAddress)).toBeVisible()
  })

  test('The old address starts a new account', async ({ page, browser }) => {
    const email = await annikaWithFlat(page)
    await changeEmail(page, email, uniqueEmail('annika-uusi'))

    const other = await browser.newPage()
    await enterCode(other, email)

    await expect(other).toHaveURL(/\/welcome/)
    await page.goto('/account')
    await expect(page.getByText('Annika', { exact: true })).toBeVisible()
    await other.close()
  })

  test('Cancelling keeps the address', async ({ page }) => {
    const email = await annikaWithFlat(page)
    await openChangeEmail(page)
    await confirmWithCurrentAddress(page, email)
    await giveNewAddress(page, uniqueEmail('annika-uusi'))

    await page.getByRole('button', { name: 'Cancel' }).click()

    await expect(page).toHaveURL('/account')
    await expect(page.getByText(email)).toBeVisible()
  })

  test('The email page needs a signed-in user', async ({ page }) => {
    await page.goto('/account/email')

    await expect(page).toHaveURL('/sign-in')
  })
})

test.describe('Confirming an email change from the current address', () => {
  test('A wrong current code stops the change', async ({ page }) => {
    const email = await signInAnnika(page)
    await openChangeEmail(page)
    const earlier = (await inbox(page.request, email)).length
    await page.getByRole('button', { name: 'Send confirmation code' }).click()
    await expect
      .poll(async () => (await inbox(page.request, email)).length)
      .toBe(earlier + 1)
    const code = await lastCodeTo(page, email)

    await page.getByLabel('Code for the current address').fill(wrongOf(code))
    await page.getByRole('button', { name: 'Continue' }).click()

    await expect(
      page.getByLabel('Code for the current address'),
    ).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByLabel('New email address')).toHaveCount(0)
  })

  test('A lost mailbox points to support', async ({ page }) => {
    await signInAnnika(page)
    await openChangeEmail(page)

    await expect(
      page.getByRole('link', { name: 'support@kotivalo.app' }),
    ).toBeVisible()
    await expect(page.getByText(/Can't open the mailbox/)).toBeVisible()
  })
})

test.describe('Confirming the new email address', () => {
  test('A malformed new address is refused', async ({ page }) => {
    const email = await signInAnnika(page)
    await openChangeEmail(page)
    await confirmWithCurrentAddress(page, email)

    await page.getByLabel('New email address').fill('annika@')
    await page
      .getByRole('button', { name: 'Send a code to the new address' })
      .click()

    await expect(page.getByLabel('New email address')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    await expect(page.getByLabel('Code for the new address')).toHaveCount(0)
  })

  test('The current address is not a new one', async ({ page }) => {
    const email = await signInAnnika(page)
    await openChangeEmail(page)
    await confirmWithCurrentAddress(page, email)

    await page.getByLabel('New email address').fill(` ${email.toUpperCase()} `)
    await page
      .getByRole('button', { name: 'Send a code to the new address' })
      .click()

    await expect(
      page.getByText('This address is already in use on your account.'),
    ).toBeVisible()
  })

  test('A wrong new code changes nothing', async ({ page }) => {
    const email = await signInAnnika(page)
    const newEmail = uniqueEmail('annika-uusi')
    await openChangeEmail(page)
    await confirmWithCurrentAddress(page, email)
    await giveNewAddress(page, newEmail)
    const code = await lastCodeTo(page, newEmail)

    await page.getByLabel('Code for the new address').fill(wrongOf(code))
    await page.getByRole('button', { name: 'Change address' }).click()

    await expect(page.getByLabel('Code for the new address')).toHaveAttribute(
      'aria-invalid',
      'true',
    )
    await page.goto('/account')
    await expect(page.getByText(email)).toBeVisible()
  })

  test('Correcting a mistyped address', async ({ page }) => {
    const email = await signInAnnika(page)
    const newEmail = uniqueEmail('annika-uusi')
    await openChangeEmail(page)
    await confirmWithCurrentAddress(page, email)
    await giveNewAddress(page, uniqueEmail('annika-usi'))

    await page.getByRole('button', { name: 'Correct the address' }).click()
    await giveNewAddress(page, newEmail)
    await enterNewAddressCode(page, newEmail)

    await expect(page).toHaveURL('/account')
    await expect(page.getByText(newEmail)).toBeVisible()
  })
})

test.describe('A new email address that already has an account', () => {
  test('The address has an account', async ({ page, browser }) => {
    const email = await signInAnnika(page)
    const jussiEmail = uniqueEmail('jussi')
    const jussi = await browser.newPage()
    await signIn(jussi, jussiEmail, 'Jussi')
    await openChangeEmail(page)
    await confirmWithCurrentAddress(page, email)
    await giveNewAddress(page, jussiEmail)

    await enterNewAddressCode(page, jussiEmail)

    await expect(page.getByRole('alert')).toContainText(
      'already has a Kotivalo account',
    )
    await expect(page).toHaveURL('/account/email')
    await jussi.close()
  })

  test('Freeing the address', async ({ page, browser }) => {
    const email = await signInAnnika(page)
    const newEmail = uniqueEmail('annika-uusi')
    const mistake = await browser.newPage()
    await signIn(mistake, newEmail, 'Annika')
    await deleteAccount(mistake, newEmail)
    await mistake.close()

    await changeEmail(page, email, newEmail)

    await expect(page.getByText(newEmail)).toBeVisible()
  })
})

test.describe('Other devices are signed out after an email change', () => {
  test('The other device is signed out', async ({ page, browser }) => {
    const email = uniqueEmail('annika')
    await signIn(page, email, 'Annika')
    const laptop = await browser.newPage()
    await signIn(laptop, email)

    await changeEmail(page, email, uniqueEmail('annika-uusi'))

    await laptop.goto('/account')
    await expect(laptop).toHaveURL('/sign-in')
    await page.goto('/account')
    await expect(page).toHaveURL('/account')
    await laptop.close()
  })
})

test.describe('The notice to the old email address', () => {
  test('The old address is told', async ({ page }) => {
    const email = await signInAnnika(page)
    const newEmail = uniqueEmail('annika-uusi')

    await changeEmail(page, email, newEmail)

    await expect
      .poll(async () => (await inbox(page.request, email)).at(-1)?.subject)
      .toBe('The email address of your Kotivalo account was changed')
    const notice = (await inbox(page.request, email)).at(-1)
    expect(notice?.text).toContain(newEmail)
    expect(notice?.text).toContain('support@kotivalo.app')
  })
})

test.describe('Invitations when the email address changes', () => {
  test('A pending invitation is mentioned before the change', async ({
    page,
    browser,
  }) => {
    const { jussi } = await invited(page, browser)

    await openChangeEmail(jussi)

    await expect(jussi.getByText(/one pending invitation/)).toBeVisible()
    await expect(
      jussi.getByRole('link', { name: 'Open the flats list' }),
    ).toBeVisible()
    await jussi.close()
  })

  test('No pending invitations', async ({ page }) => {
    await signInAnnika(page)

    await openChangeEmail(page)

    await expect(page.getByText(/pending invitation/)).toHaveCount(0)
  })

  test('An invitation to the old address stays there', async ({
    page,
    browser,
  }) => {
    const { id, jussi, jussiEmail } = await invited(page, browser)
    const newEmail = uniqueEmail('jussi-uusi')

    await changeEmail(jussi, jussiEmail, newEmail)

    await jussi.goto('/')
    await expect(invitationCard(jussi)).toHaveCount(0)
    await openSharing(page, id)
    await expect(pending(page)).toContainText(jussiEmail)
    await expect(pending(page)).not.toContainText(newEmail)
    await jussi.close()
  })

  test('An invitation to the new address appears', async ({
    page,
    browser,
  }) => {
    const { id, jussi, jussiEmail } = await invited(page, browser)
    const newEmail = uniqueEmail('jussi-uusi')
    await openSharing(page, id)
    await invite(page, newEmail)
    await expect(pending(page)).toContainText(newEmail)

    await changeEmail(jussi, jussiEmail, newEmail)

    await jussi.goto('/')
    await expect(invitationCard(jussi)).toHaveCount(1)
    await jussi.close()
  })
})

test.describe('Limiting email change codes', () => {
  test('The fourth code to the current address is refused', async ({
    page,
  }) => {
    const email = await signInAnnika(page)
    await openChangeEmail(page)
    const earlier = (await inbox(page.request, email)).length
    await page.getByRole('button', { name: 'Send confirmation code' }).click()
    for (let sent = 1; sent < 3; sent++) {
      await expect
        .poll(async () => (await inbox(page.request, email)).length)
        .toBe(earlier + sent)
      await page.getByRole('button', { name: 'Send a new code' }).click()
    }
    await expect
      .poll(async () => (await inbox(page.request, email)).length)
      .toBe(earlier + 3)

    await page.getByRole('button', { name: 'Send a new code' }).click()

    await expect(page.getByRole('alert')).toBeVisible()
    expect(await inbox(page.request, email)).toHaveLength(earlier + 3)
  })
})
