// What is new (openspec: whats-new). The test hook sets what an account has
// seen (platform/test-inbox.server.ts); a new account has seen everything.
import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { waitForHydration } from './sign-in'

/** The back button's name on the page, in English. */
export const BACK = 'Back to account'

/** Sets the newest entry `email` has seen; without `seen`, none. */
export async function setNewsSeen(
  request: APIRequestContext,
  email: string,
  seen?: string,
): Promise<void> {
  const query = new URLSearchParams(seen ? { email, seen } : { email })
  const response = await request.post(`/api/test/whats-new?${query}`)
  expect(response.status()).toBe(204)
}

export async function openWhatsNew(page: Page): Promise<void> {
  await page.goto('/account/whats-new')
  await waitForHydration(page)
}

/** A link's name with the dot: the label, a comma and the word for new. */
export function newsName(label: string, word: string): RegExp {
  return new RegExp(`^${label}\\s*, ${word}$`)
}
