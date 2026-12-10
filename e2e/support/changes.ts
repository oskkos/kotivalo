// The change history from Playwright (openspec: change-history). The app is
// in English (the browser's language).
import type { Page } from '@playwright/test'
import { waitForHydration } from './sign-in'

/** Opens a flat's details page. */
export async function openDetails(page: Page, flatId: string) {
  await page.goto(`/properties/${flatId}`)
  await waitForHydration(page)
}

/** Opens a flat's change history page. */
export async function openChangeHistory(page: Page, flatId: string) {
  await page.goto(`/properties/${flatId}/changes`)
  await waitForHydration(page)
}

/** The details page's section of the latest changes. */
export const latestChanges = (page: Page) =>
  page.getByRole('region', { name: 'Latest changes' })

/** The details page's card for a flat Plus doesn't cover. */
export const changeHistoryCard = (page: Page) =>
  page.getByRole('region', { name: 'Change history' })
