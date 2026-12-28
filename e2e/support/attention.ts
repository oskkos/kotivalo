// What needs attention on the flats list from Playwright (openspec:
// attention). The app is in English (the browser's language).
import { expect, type Page } from '@playwright/test'
import { openAmounts, setAmount } from './amounts'
import { addFlat, flatId, housingCompany, kuusikuja } from './flats'
import { waitForHydration } from './sign-in'

/**
 * Adds a flat with its housing company details and a maintenance charge, so
 * that nothing about it needs attention, and lands on the list. Returns its id.
 */
export async function completeFlat(
  page: Page,
  streetAddress: string,
): Promise<string> {
  await addFlat(page, { ...kuusikuja, ...housingCompany, streetAddress })
  const id = await flatId(page, streetAddress)
  await openAmounts(page, id)
  await setAmount(page, 'Maintenance charge', '250', '01/01/2020')
  await page.goto('/')
  await waitForHydration(page)
  return id
}

/** The row on a narrow window: "3 things need attention". */
export const attentionRow = (page: Page) =>
  page.getByRole('button', { name: /attention$/ })

/** The card in the right column of a wide window. */
export const attentionCard = (page: Page) =>
  page.getByRole('region', { name: 'Needs attention' })

/** The dialog the row opens. */
export const attentionDialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Needs attention' })

/** Opens the dialog from the row. */
export async function openAttention(page: Page) {
  await attentionRow(page).click()
  await expect(attentionDialog(page)).toBeVisible()
}
