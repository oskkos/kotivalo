// The rent account and the rent invoice card from Playwright (openspec:
// rent-invoices). The app is in English (the browser's language).
import { expect, type Page } from '@playwright/test'
import { waitForHydration } from './sign-in'

/** Opens a flat's Tenancy page. */
export async function openTenancy(page: Page, flatId: string) {
  await page.goto(`/properties/${flatId}/tenancy`)
  await waitForHydration(page)
}

/** The Tenancy page's rent invoice card. */
export const rentInvoiceCard = (page: Page) =>
  page.getByRole('region', { name: 'Rent invoice' })

/** The IBAN as the card shows it, e.g. `FI21 1234 5600 0007 85`. */
export const ACCOUNT = {
  iban: 'FI21 1234 5600 0007 85',
  holder: 'Annika Laine',
}

/**
 * Opens the account dialog from the card (*Add the payee's account*, or
 * *Edit* when an account is set).
 */
export async function openRentAccount(page: Page) {
  const card = rentInvoiceCard(page)
  const add = card.getByRole('button', { name: "Add the payee's account" })
  if ((await add.count()) > 0) {
    await add.click()
  } else {
    await card.getByRole('button', { name: 'Edit' }).click()
  }
  await expect(
    page.getByRole('dialog', { name: "Payee's account" }),
  ).toBeVisible()
}

/** Types the account into the open dialog and saves it. */
export async function saveRentAccount(
  page: Page,
  account: { iban: string; holder: string } = ACCOUNT,
) {
  const dialog = page.getByRole('dialog', { name: "Payee's account" })
  await dialog
    .getByRole('textbox', { name: 'Account number (IBAN)' })
    .fill(account.iban)
  await dialog
    .getByRole('textbox', { name: "Payee's name" })
    .fill(account.holder)
  await dialog.getByRole('button', { name: 'Save account' }).click()
}

/** Sets the current tenancy's rent account through the card's dialog. */
export async function setRentAccount(
  page: Page,
  account: { iban: string; holder: string } = ACCOUNT,
) {
  await openRentAccount(page)
  await saveRentAccount(page, account)
  await expect(page.getByRole('dialog')).toHaveCount(0)
}
