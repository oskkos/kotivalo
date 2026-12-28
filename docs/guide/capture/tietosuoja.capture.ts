// Tietosuoja ja käyttöehdot: the privacy notice and the terms, read without
// signing in.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { shot } from './shot'
import { signedOut } from './ui'

// Read without signing in.
test.use({ storageState: signedOut })

test('The privacy notice and the terms of use', async ({ page }) => {
  await page.goto('/privacy?from=%2Fsign-in')
  await waitForHydration(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await shot(page, 'privacy-notice')

  await page.goto('/terms?from=%2Fsign-in')
  await waitForHydration(page)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await shot(page, 'terms-of-use')
})
