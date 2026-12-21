// The income and costs page from Playwright. The app is in English (the
// browser's language).
import type { Locator, Page } from '@playwright/test'
import { waitForHydration } from './sign-in'

/** Opens a flat's income and costs page, on a year when given. */
export async function openLedger(page: Page, flatId: string, year?: number) {
  await page.goto(
    `/properties/${flatId}/ledger${year === undefined ? '' : `?year=${String(year)}`}`,
  )
  await waitForHydration(page)
}

/** The card of a month (its English name) in the list of months. */
export const ledgerMonth = (page: Page, month: string): Locator =>
  page
    .getByRole('list', { name: 'Months' })
    .getByRole('listitem')
    .filter({ has: page.getByRole('heading', { name: month, exact: true }) })

/** The card of the year's totals. */
export const ledgerYear = (page: Page, year: number): Locator =>
  page.getByRole('region', { name: `Year ${String(year)}` })
