// The income and costs page from Playwright. The app is in English (the
// browser's language).
import type { Locator, Page } from '@playwright/test'
import { openAmounts, setAmount } from './amounts'
import { currentTenancyId, openRentMonth, recordPayment } from './rent-payments'
import { ownerWithFlat } from './sharing'
import { waitForHydration } from './sign-in'
import { addTenant } from './tenancies'
import { logEntry } from './transactions'

const lastYear = new Date().getFullYear() - 1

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

/** The table of the months, from 1200 px. */
export const ledgerMonthsTable = (page: Page): Locator =>
  page.getByRole('region', { name: 'Months in one table' })

/**
 * Annika's flat: the maintenance charge 214 € from January last year, Aino
 * Koski's tenancy from March last year, March's rent of 890 € paid on the
 * 3rd, and an insurance entry of 240 € on 10 May.
 */
export async function flatWithLedger(page: Page, flat?: string) {
  const id = flat ?? (await ownerWithFlat(page))
  await openAmounts(page, id)
  await setAmount(
    page,
    'Maintenance charge',
    '214',
    `01/01/${String(lastYear)}`,
  )
  await addTenant(page, id, {
    name: 'Aino Koski',
    start: `01/03/${String(lastYear)}`,
    rent: '890',
  })
  const tenancy = await currentTenancyId(page, id)
  await openRentMonth(page, id, tenancy, `${String(lastYear)}-03`)
  await recordPayment(page, {
    amount: '890',
    paidOn: `03/03/${String(lastYear)}`,
  })
  await logEntry(page, id, {
    type: 'Expense',
    category: 'Insurance',
    amount: '240',
    date: `10/05/${String(lastYear)}`,
  })
  return { id, tenancy }
}
