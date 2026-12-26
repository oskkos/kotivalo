// The statistics page from Playwright. Months are relative to today, because
// the page counts full months up to the last one before the current month.
// The app is in English (the browser's language): dates are dd/mm/yyyy.
import { expect, type Page } from '@playwright/test'
import { addFlat, flatId, kuusikuja } from './flats'
import { todayInFinland } from './data-export'
import { currentTenancyId, openRentMonth, recordPayment } from './rent-payments'
import { waitForHydration } from './sign-in'
import { addTenant } from './tenancies'

/** The month `ago` months before the current one (Finland): 0 is the current month, 1 the last full one. */
export function monthAgo(ago: number): {
  /** `YYYY-MM` */
  month: string
  /** As in the month lists: `March`, 2026. */
  name: string
  year: number
  /** The day of the month as typed, `dd/mm/yyyy`. */
  typed: (day: number) => string
} {
  const [year, month] = todayInFinland().split('-').map(Number) as [
    number,
    number,
  ]
  const index = year * 12 + month - 1 - ago
  const y = String(Math.floor(index / 12))
  const m = String((index % 12) + 1).padStart(2, '0')
  return {
    month: `${y}-${m}`,
    name: new Intl.DateTimeFormat('en', {
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(`${y}-${m}-01`)),
    year: Number(y),
    typed: (day) => `${String(day).padStart(2, '0')}/${m}/${y}`,
  }
}

/** Opens `/statistics` (with a query such as `?view=year`) and waits for the page. */
export async function openStatistics(page: Page, query = '') {
  await page.goto(`/statistics${query}`)
  await expect(
    page.getByRole('heading', { level: 1, name: 'Statistics' }),
  ).toBeVisible()
  await waitForHydration(page)
}

/**
 * Adds a tenant at `rent` € from `start` (as typed) to the flat and records
 * the rent payments of the last `months` full months, each paid on the 3rd of
 * its month, through the app's own forms.
 */
export async function recordRecentRent(
  page: Page,
  id: string,
  options: { start: string; months?: number; rent?: string },
): Promise<void> {
  const { start, months = 3, rent = '890' } = options
  await addTenant(page, id, {
    name: 'Aino Koski',
    start,
    contractMade: start,
    rent,
  })
  if (months > 0) {
    const tenancy = await currentTenancyId(page, id)
    for (let ago = months; ago >= 1; ago--) {
      const when = monthAgo(ago)
      await openRentMonth(page, id, tenancy, when.month)
      await recordPayment(page, { amount: rent, paidOn: when.typed(3) })
    }
  }
}

/**
 * Adds a flat owned since before its tenant, with a tenant at 890 € and the
 * rent payments of the last `months` full months. Returns the flat's id.
 */
export async function flatWithRent(
  page: Page,
  options: {
    flat?: Parameters<typeof addFlat>[1]
    months?: number
    rent?: string
  } = {},
): Promise<string> {
  const { flat = kuusikuja, months = 3, rent = '890' } = options
  const since = monthAgo(months + 1).typed(1)
  await addFlat(page, { ...flat, ownedSince: since })
  const id = await flatId(page, flat.streetAddress)
  await recordRecentRent(page, id, { start: since, months, rent })
  return id
}

export const netResult = (page: Page) =>
  page.getByRole('region', { name: 'Net result', exact: true })

export const rentAndCharges = (page: Page) =>
  page.getByRole('region', { name: 'Rent and charges', exact: true })

export const incomeAndCosts = (page: Page) =>
  page.getByRole('region', { name: 'Income and costs', exact: true })

/** A category under the income and costs chart, with its sum: `Annual repairs`. */
export const category = (page: Page, name: string) =>
  incomeAndCosts(page).getByRole('listitem').filter({ hasText: name })

/** The one table of all the figures, shown from 1200 px. */
export const allFiguresTable = (page: Page) =>
  page.getByRole('table', { name: 'Figures in one table' })

/** A month's heading in the one table: `11/2026`. */
export const monthColumn = (when: ReturnType<typeof monthAgo>) =>
  `${String(Number(when.month.slice(5)))}/${String(when.year)}`

/** Shows the figures by year. */
export async function showYears(page: Page) {
  await page.getByRole('button', { name: 'By year' }).click()
  await expect(page).toHaveURL(/view=year/)
}

/** The flat selector's button under the person selector. */
export const flatButton = (page: Page) =>
  page.getByRole('button', { name: /^Flat/ })

/** Opens the *Flat* sheet and chooses `name`. */
export async function chooseFlat(page: Page, name: string | RegExp) {
  await flatButton(page).click()
  await page.getByRole('dialog').getByRole('radio', { name }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
}

/** Opens a chart's table from its section and returns the table. */
export async function openTable(section: ReturnType<typeof netResult>) {
  await section
    .getByRole('button', { name: 'Show the figures as a table' })
    .click()
  return section.getByRole('table')
}
