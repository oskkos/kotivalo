// Buying Kotivalo Plus on the fake payment provider (PAYMENTS=fake): its
// pages are GET /api/test/payments, in English whatever the app's language.
// Call them after `signIn`.
import { expect, type Page } from '@playwright/test'
import { waitForHydration } from './sign-in'

export type Interval = 'Year' | 'Month'

/** Opens the purchase page, chooses the interval and goes to pay. */
export async function openPayment(
  page: Page,
  interval: Interval = 'Year',
): Promise<void> {
  await page.goto('/plus')
  await waitForHydration(page)
  await page.getByRole('radio', { name: interval }).check()
  await page
    .getByRole('checkbox', { name: 'I have read and accept the terms of use' })
    .check()
  await page.getByRole('button', { name: 'Get Kotivalo Plus' }).click()
  await expect(
    page.getByRole('heading', { name: 'Fake payment page' }),
  ).toBeVisible()
}

/** Answers on the payment page. */
export async function answerPayment(
  page: Page,
  answer: 'pay' | 'unconfirmed' | 'leave',
): Promise<void> {
  await page.locator(`button[value="${answer}"]`).click()
}

/** Buys Plus and waits for the page after buying. */
export async function buyPlus(
  page: Page,
  interval: Interval = 'Year',
): Promise<void> {
  await openPayment(page, interval)
  await answerPayment(page, 'pay')
  await expect(page).toHaveURL(/\/plus\/ready$/)
  await expect(
    page.getByRole('heading', { name: 'You now have Kotivalo Plus' }),
  ).toBeVisible()
}

export type ProviderChange =
  'end_at_period_end' | 'fail_renewal' | 'recover' | 'give_up'

/**
 * Opens the management page from the account page and does one change there,
 * or only returns. Ends on the account page.
 */
export async function manageSubscription(
  page: Page,
  change?: ProviderChange,
): Promise<void> {
  await page.goto('/account')
  await waitForHydration(page)
  await page.getByRole('button', { name: 'Manage subscription' }).click()
  await expect(
    page.getByRole('heading', { name: 'Fake management page' }),
  ).toBeVisible()
  await page
    .locator(
      change === undefined
        ? 'button[value="back"]'
        : `button[value^="${change}:"]`,
    )
    .first()
    .click()
  await expect(page).toHaveURL(/\/account(\?.*)?$/)
  await waitForHydration(page)
}

/** Ends the subscription from the account page's card, and is sent back. */
export async function endSubscription(page: Page): Promise<void> {
  await page.goto('/account')
  await waitForHydration(page)
  await page.getByRole('button', { name: 'End subscription' }).click()
  await expect(
    page.getByRole('heading', { name: 'Fake ending page' }),
  ).toBeVisible()
  await page.locator('button[value^="end_at_period_end:"]').click()
  await expect(page).toHaveURL(/\/account(\?.*)?$/)
  await waitForHydration(page)
}

/** Closes selling for every request of the page, as in production for now. */
export async function closeSelling(page: Page): Promise<void> {
  await page.setExtraHTTPHeaders({ 'x-test-payments': 'off' })
}

/**
 * Closes new purchases for every request of the page, as `PLUS_SALES` does:
 * subscribers still manage and withdraw. Replaces `closeSelling`'s header.
 */
export async function closeNewPurchases(page: Page): Promise<void> {
  await page.setExtraHTTPHeaders({ 'x-test-sales': 'closed' })
}
