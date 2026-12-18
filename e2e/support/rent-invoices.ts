// The rent account and the rent invoice card from Playwright (openspec:
// rent-invoices). The app is in English (the browser's language).
import { expect, type Locator, type Page } from '@playwright/test'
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

/** The download dialog opened from the card's *Download invoice* button. */
export async function openDownload(page: Page) {
  await rentInvoiceCard(page)
    .getByRole('button', { name: 'Download invoice' })
    .click()
  const dialog = page.getByRole('dialog', { name: 'Download invoice' })
  await expect(
    dialog.getByRole('button', { name: 'Download PDF' }),
  ).toBeVisible()
  return dialog
}

/** The months offered and the first and last chosen in the download dialog, as `YYYY-MM`. */
export async function periodValues(dialog: Locator) {
  const first = dialog.getByLabel('First month', { exact: true })
  const last = dialog.getByLabel('Last month', { exact: true })
  const offered = await first
    .locator('option')
    .evaluateAll((options) =>
      options.map((option) => (option as HTMLOptionElement).value),
    )
  return {
    offered,
    from: await first.inputValue(),
    to: await last.inputValue(),
  }
}

/** Chooses the first and the last month by their `YYYY-MM` values. */
export async function choosePeriod(dialog: Locator, from: string, to: string) {
  await dialog.getByLabel('First month', { exact: true }).selectOption(from)
  await dialog.getByLabel('Last month', { exact: true }).selectOption(to)
}

/** Reads a download's bytes. */
export async function downloadedBytes(download: {
  createReadStream: () => Promise<NodeJS.ReadableStream>
}): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of await download.createReadStream()) {
    chunks.push(chunk as Buffer)
  }
  return Buffer.concat(chunks)
}
