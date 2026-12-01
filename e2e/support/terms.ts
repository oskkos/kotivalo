// Plays an account that signed up before the terms existed, or accepted an
// older version (the test hook in platform/test-inbox.server.ts).
import { expect, type APIRequestContext } from '@playwright/test'

/** Sets the terms version `email` has accepted; none without `version`. */
export async function setAcceptedTermsVersion(
  request: APIRequestContext,
  email: string,
  version?: number,
): Promise<void> {
  const query = new URLSearchParams({ email })
  if (version !== undefined) {
    query.set('version', String(version))
  }
  const response = await request.post(`/api/test/terms-version?${query}`)
  expect(response.status()).toBe(204)
}
