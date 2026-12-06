// Plays a user with or without Kotivalo Plus (the test hook in
// platform/test-inbox.server.ts). Call it after the account exists.
import { expect, type APIRequestContext } from '@playwright/test'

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
