// Plays a user with or without Kotivalo Plus (the test hook in
// platform/test-inbox.server.ts). Call it after the account exists.
import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { waitForHydration } from './sign-in'

/** Gives `email` Plus, or takes it away with `plus = false`. */
export async function setPlus(
  request: APIRequestContext,
  email: string,
  plus = true,
): Promise<void> {
  const query = new URLSearchParams({ email, plus: String(plus) })
  const response = await request.post(`/api/test/plus?${query}`)
  expect(response.status()).toBe(204)
}

/**
 * Gives the page's signed-in user Plus, or takes it away, by the address the
 * account page shows: for tests whose helpers sign in with their own address.
 */
export async function setPlusOf(page: Page, plus = true): Promise<void> {
  await page.goto('/account')
  await waitForHydration(page)
  const email = await page
    .getByText(/@example\.com$/)
    .first()
    .textContent()
  await setPlus(page.request, email ?? '', plus)
}
