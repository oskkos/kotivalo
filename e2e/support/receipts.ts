// Reading a receipt into the entry form from Playwright (openspec:
// receipt-reading). The capture provider answers with fixed readings, and the
// request header `x-test-reading` picks which; it is honoured only by the
// capture, never by Mistral. The app is in English (the browser's language).
import { expect, type Locator, type Page } from '@playwright/test'
import { waitForHydration } from './sign-in'

/** What the capture answers (src/server/platform/ai.server.ts, `ANSWERS`). */
export type Reading =
  | 'receipt'
  | 'invoice'
  | 'housing_charge'
  | 'other'
  | 'empty'
  | 'negative'
  | 'future'
  | 'no_category'
  | 'fail'
  | 'slow'

/**
 * Makes every request of the page ask for the reading. Call it before the
 * receipt is chosen; it can be called again to change the answer.
 */
export async function readingAs(page: Page, reading: Reading) {
  await page.setExtraHTTPHeaders({ 'x-test-reading': reading })
}

/** Opens a flat's new expense form. */
export async function openNewEntry(page: Page, flatId: string) {
  await page.goto(`/transactions/new?propertyId=${flatId}`)
  await waitForHydration(page)
}

/** Chooses a file for the receipt, as the file field's input does. */
export async function chooseReceipt(
  page: Page,
  file: { name: string; mimeType: string; buffer: Buffer },
) {
  await page.getByLabel('Take a photo or choose a file').setInputFiles(file)
}

/**
 * Chooses the file and waits for the server's answer to its reading, which is
 * the one POST of a server function the choice makes.
 */
export async function chooseAndWait(
  page: Page,
  file: { name: string; mimeType: string; buffer: Buffer },
) {
  const answered = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      response.url().includes('/_serverFn/'),
  )
  await chooseReceipt(page, file)
  await answered
}

/** The switch that turns receipt reading off and on. */
export const readingSwitch = (page: Page): Locator =>
  page.getByRole('switch', { name: 'Fill in the details with AI' })

/** The receipt card's status line, the first status on the form. */
export const receiptStatus = (page: Page): Locator =>
  page.getByRole('status').first()

export const amountField = (page: Page) =>
  page.getByRole('textbox', { name: 'Amount' })
export const dateField = (page: Page) =>
  page.getByRole('textbox', { name: 'Date' })
export const noteField = (page: Page) =>
  page.getByRole('textbox', { name: 'Description' })

/** The capture's default receipt, as the form shows it. */
export const CAPTURED_RECEIPT = {
  amount: '64.15',
  date: '14/11/2026',
  category: 'Annual repair',
  note: 'Seinämaali ja maalitela · Rauta-Esimerkki Oy',
}

/** A PDF of `bytes` bytes: valid at its start, padded after. */
export function largePdf(bytes: number) {
  const head = Buffer.from('%PDF-1.4\n%%EOF\n')
  return {
    name: 'iso.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.concat([head, Buffer.alloc(bytes - head.length, 0x20)]),
  }
}

export async function expectFilledFromReceipt(page: Page) {
  await expect(amountField(page)).toHaveValue(CAPTURED_RECEIPT.amount)
  await expect(dateField(page)).toHaveValue(CAPTURED_RECEIPT.date)
  await expect(noteField(page)).toHaveValue(CAPTURED_RECEIPT.note)
}
