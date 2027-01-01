// Entries from Playwright, through the app's own form. The app is in English
// (the tests' language): dates are dd/mm/yyyy.
import { expect, type Locator, type Page } from '@playwright/test'
import { waitForHydration } from './sign-in'

export interface EntryInput {
  type?: 'Income' | 'Expense'
  category: string
  amount: string
  /** dd/mm/yyyy */
  date: string
  note?: string
  /** An improvement's deduction choice; the form starts on the first. */
  deduction?:
    'Straight-line depreciation over 10 years' | 'Added to the acquisition cost'
  receipt?: { name: string; mimeType: string; buffer: Buffer }
}

/** Logs an entry for a flat through its form and waits for its Entries page. */
export async function logEntry(page: Page, flatId: string, entry: EntryInput) {
  await page.goto(`/transactions/new?propertyId=${flatId}`)
  await waitForHydration(page)
  await fillEntry(page, entry)
  await page.getByRole('button', { name: /^Save (income|expense)$/ }).click()
  await expect(
    page.getByRole('heading', { name: 'Entries', exact: true }),
  ).toBeVisible()
}

export async function fillEntry(page: Page, entry: EntryInput) {
  if (entry.type) {
    await page.getByRole('button', { name: entry.type, exact: true }).click()
  }
  await page.getByRole('button', { name: entry.category, exact: true }).click()
  if (entry.deduction !== undefined) {
    await page
      .getByRole('group', { name: 'How it is deducted' })
      .getByRole('button', { name: entry.deduction })
      .click()
  }
  await page.getByRole('textbox', { name: 'Amount' }).fill(entry.amount)
  // Emptied first: typing today's date, the field's default, is no change, and
  // a receipt's reading would then replace it.
  const date = page.getByRole('textbox', { name: 'Date' })
  await date.fill('')
  await date.fill(entry.date)
  if (entry.note !== undefined) {
    await page.getByRole('textbox', { name: 'Description' }).fill(entry.note)
  }
  if (entry.receipt) {
    await page
      .getByLabel('Take a photo or choose a file')
      .setInputFiles(entry.receipt)
  }
}

/** The table of a year's entries, from 1200 px. */
export const entriesTable = (page: Page): Locator =>
  page.getByRole('region', { name: 'Entries in one table' })

/**
 * An open entry's details. The page also holds its year's list, hidden on a
 * phone, so look for the entry's texts in here.
 */
export const entryDetails = (page: Page): Locator =>
  page.getByRole('region', { name: /^(Income|Expense)$/ })

/**
 * Two expenses last year: an annual repair of 145.50 € on 3 November with the
 * note Putkimies and a receipt, and insurance of 98 € on 18 June without one.
 * Returns the year.
 */
export async function twoExpenses(page: Page, flatId: string): Promise<number> {
  const year = new Date().getFullYear() - 1
  await logEntry(page, flatId, {
    category: 'Annual repair',
    amount: '145,50',
    date: `03/11/${String(year)}`,
    note: 'Putkimies',
    receipt: await jpegPhoto(page, 900, 1200),
  })
  await logEntry(page, flatId, {
    category: 'Insurance',
    amount: '98',
    date: `18/06/${String(year)}`,
  })
  return year
}

/** A real JPEG of the given size, drawn by the browser. */
export async function jpegPhoto(page: Page, width: number, height: number) {
  const base64 = await page.evaluate(
    async ([w, h]) => {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const context = canvas.getContext('2d')
      if (!context) {
        throw new Error('No canvas')
      }
      context.fillStyle = '#ffffff'
      context.fillRect(0, 0, w, h)
      context.fillStyle = '#2b1b3d'
      context.fillRect(w / 4, h / 4, w / 2, h / 2)
      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(resolve, 'image/jpeg', 0.9)
      })
      if (!blob) {
        throw new Error('No image')
      }
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let binary = ''
      for (const byte of bytes) {
        binary += String.fromCharCode(byte)
      }
      return btoa(binary)
    },
    [width, height] as const,
  )
  return {
    name: 'IMG_0001.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from(base64, 'base64'),
  }
}

/** A small, valid PDF. */
export function pdfReceipt() {
  const text =
    '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n'
  return {
    name: 'kuitti.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from(text),
  }
}
