// The data export from Playwright: the download on the account page, read
// back. The app is in English (the browser's language) unless `useFinnish`
// switches the account to Finnish first.
import { readFileSync } from 'node:fs'
import { expect, type Page } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'
import { waitForHydration } from './sign-in'

const BUTTON = /^(Lataa tiedot|Ladda ned uppgifterna|Download your data)$/

export async function openAccount(page: Page) {
  await page.goto('/account')
  await waitForHydration(page)
}

/** Switches the account to Finnish and lands on its account page. */
export async function useFinnish(page: Page) {
  await openAccount(page)
  await page
    .getByRole('group', { name: 'Language' })
    .getByRole('button', { name: 'Suomi' })
    .click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Tili' }),
  ).toBeVisible()
  await waitForHydration(page)
}

export interface Downloaded {
  fileName: string
  /** The ZIP's entries by path. */
  files: Record<string, Uint8Array>
  /** An entry as text. */
  text(path: string): string
}

/**
 * Selects the download button on the account page, waits for the download
 * and returns its file name and its entries unzipped.
 */
export async function downloadExport(page: Page): Promise<Downloaded> {
  await openIfNeeded(page)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: BUTTON }).click()
  const saved = await download
  const path = await saved.path()
  const files = unzipSync(new Uint8Array(readFileSync(path)))
  return {
    fileName: saved.suggestedFilename(),
    files,
    text: (name) => strFromU8(files[name] ?? new Uint8Array()),
  }
}

async function openIfNeeded(page: Page) {
  if (!page.url().endsWith('/account')) {
    await openAccount(page)
  }
}

/** Today in Finland as `YYYY-MM-DD`, as the ZIP's name has it. */
export function todayInFinland() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Helsinki',
  }).format(new Date())
}
