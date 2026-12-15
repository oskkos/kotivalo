// Changing the account's email address from Playwright, through the app's own
// page. The codes are read from the test inbox. The app is in English (the
// browser's language).
import { expect, type Page } from '@playwright/test'
import { codeFor, inbox, waitForHydration } from './sign-in'

/** Opens `/account/email` and waits for the page. */
export async function openChangeEmail(page: Page) {
  await page.goto('/account/email')
  await waitForHydration(page)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Change email address' }),
  ).toBeVisible()
}

/**
 * Step 1: requests the current address's code, fills it in and continues.
 * Returns the code. Waits for the new address field.
 */
export async function confirmWithCurrentAddress(page: Page, email: string) {
  const earlier = (await inbox(page.request, email)).length
  await page.getByRole('button', { name: 'Send confirmation code' }).click()
  const code = await codeFor(page.request, email, earlier + 1)
  await page.getByLabel('Code for the current address').fill(code)
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByLabel('New email address')).toBeVisible()
  return code
}

/** Step 2: gives the new address; waits for the code field. */
export async function giveNewAddress(page: Page, address: string) {
  await page.getByLabel('New email address').fill(address)
  await page
    .getByRole('button', { name: 'Send a code to the new address' })
    .click()
  await expect(page.getByLabel('Code for the new address')).toBeVisible()
}

/** The code in the last email to `address`. */
export async function lastCodeTo(page: Page, address: string) {
  const emails = await inbox(page.request, address)
  const code = /^\d{6}$/m.exec(emails.at(-1)?.text ?? '')?.[0]
  if (code === undefined) {
    throw new Error(`No code in the email to ${address}`)
  }
  return code
}

/** Step 3: fills in the code that the new address got and changes. */
export async function enterNewAddressCode(page: Page, address: string) {
  const code = await lastCodeTo(page, address)
  await page.getByLabel('Code for the new address').fill(code)
  await page.getByRole('button', { name: 'Change address' }).click()
}

/**
 * The whole change of the signed-in user `email` to `newEmail`: opens the
 * page, goes through the three steps and waits for the account page.
 */
export async function changeEmail(page: Page, email: string, newEmail: string) {
  await openChangeEmail(page)
  await confirmWithCurrentAddress(page, email)
  await giveNewAddress(page, newEmail)
  await enterNewAddressCode(page, newEmail)
  await expect(page).toHaveURL('/account')
  await expect(page.getByText(newEmail)).toBeVisible()
}
