// Rent payments from Playwright, through the app's own pages. The app is in
// English (the browser's language).
import { expect, type Page } from '@playwright/test'
import { waitForHydration } from './sign-in'

/** The current tenancy's id, read from the Tenancy page's edit link. */
export async function currentTenancyId(page: Page, flatId: string) {
  await page.goto(`/properties/${flatId}/tenancy`)
  const href = await page
    .getByRole('link', { name: 'Edit the tenancy' })
    .getAttribute('href')
  const id = /\/tenancy\/([^/]+)\/edit/.exec(href ?? '')?.[1]
  if (id === undefined) {
    throw new Error('no current tenancy')
  }
  return id
}

/** Opens a month's payments page, e.g. month `2026-01`. */
export async function openRentMonth(
  page: Page,
  flatId: string,
  tenancyId: string,
  month: string,
) {
  await page.goto(`/properties/${flatId}/rent/${tenancyId}/${month}`)
  await waitForHydration(page)
}

/** Records a payment from the open month page, through the dialog. */
export async function recordPayment(
  page: Page,
  payment: { amount?: string; paidOn?: string },
) {
  await page.getByRole('button', { name: 'Add rent payment' }).click()
  const dialog = page.getByRole('dialog')
  if (payment.amount !== undefined) {
    await dialog
      .getByRole('textbox', { name: 'Amount (€)' })
      .fill(payment.amount)
  }
  if (payment.paidOn !== undefined) {
    await dialog
      .getByRole('textbox', { name: 'Payment date' })
      .fill(payment.paidOn)
  }
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(dialog).toBeHidden()
}

/** Opens the rent payments page on a year. */
export async function openRentPayments(
  page: Page,
  flatId: string,
  year: number | string,
) {
  await page.goto(`/properties/${flatId}/rent?year=${String(year)}`)
  await waitForHydration(page)
}

/** Opens the confirmation of marking a year's rent as paid. */
export async function openMarkYear(page: Page, year: number | string) {
  await page
    .getByRole('button', { name: `Mark rent for ${String(year)} as paid` })
    .click()
  return page.getByRole('dialog')
}

/** Marks the open page's year as paid with every month ticked. */
export async function markYearPaid(page: Page, year: number | string) {
  const dialog = await openMarkYear(page, year)
  await dialog.getByRole('button', { name: 'Save payments' }).click()
  await expect(dialog).toBeHidden()
}

/** The year's months as a table, from 1200 px. */
export const rentTable = (page: Page) =>
  page.getByRole('region', { name: 'Rent payments by month in one table' })

/** A month's row in that table, e.g. `November`. */
export const rentRow = (page: Page, month: string) =>
  rentTable(page).getByRole('row').filter({ hasText: month })
