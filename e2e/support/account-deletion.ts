// Deleting one's account from Playwright, through the app's own page. The
// code is read from the test inbox. The app is in English (the browser's
// language).
import { expect, type Page } from '@playwright/test'
import { codeFor, inbox, waitForHydration } from './sign-in'

/** Opens `/account/delete` and waits for the page. */
export async function openDeleteAccount(page: Page) {
  await page.goto('/account/delete')
  await waitForHydration(page)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Delete account' }),
  ).toBeVisible()
}

/** Requests the confirmation code and fills it in, without confirming. */
export async function requestDeletionCode(page: Page, email: string) {
  const earlier = (await inbox(page.request, email)).length
  await page.getByRole('button', { name: 'Send confirmation code' }).click()
  const code = await codeFor(page.request, email, earlier + 1)
  await page.getByLabel('Confirmation code').fill(code)
  return code
}

/**
 * Deletes the account of the signed-in user `email`: opens the page,
 * requests the code, reads it from the inbox and confirms. Waits for the
 * sign-in page.
 */
export async function deleteAccount(page: Page, email: string) {
  await openDeleteAccount(page)
  await requestDeletionCode(page, email)
  await page.getByRole('button', { name: 'Delete account permanently' }).click()
  await expect(page).toHaveURL('/sign-in')
}
