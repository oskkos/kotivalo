// A tenancy's rent increase terms from Playwright, through the app's own form
// (openspec: rent-increases). The app is in English (the tests' language).
import { expect, type Page } from '@playwright/test'
import { waitForHydration } from './sign-in'
import { TENANCY_PAGE } from './tenancies'

/** The card _Rent increase_ on the Tenancy page. */
export const rentIncreaseCard = (page: Page) =>
  page.getByRole('region', { name: 'Rent increase', exact: true })

/** A value of the card, by its label. */
export const cardValue = (page: Page, label: string) =>
  rentIncreaseCard(page)
    .getByText(label, { exact: true })
    .locator('xpath=following-sibling::dd')

/** Makes every request of the page fail to read the index figures. */
export async function failIndexFigures(page: Page) {
  await page.setExtraHTTPHeaders({ 'x-test-index': 'fail' })
}

/** Opens the terms form from the card, to add or to edit. */
export async function openIncreaseTerms(page: Page) {
  await waitForHydration(page)
  await rentIncreaseCard(page).getByRole('link').click()
  await expect(
    page.getByRole('heading', { level: 1, name: 'Rent increase terms' }),
  ).toBeVisible()
  await waitForHydration(page)
}

export async function chooseReferenceMonth(
  page: Page,
  month: string,
  year: string,
) {
  const group = page.getByRole('group', { name: 'Reference month' })
  await group.getByRole('combobox', { name: 'Month' }).selectOption(month)
  await group.getByRole('combobox', { name: 'Year' }).selectOption(year)
}

export async function saveIncreaseTerms(page: Page) {
  await page.getByRole('button', { name: 'Save rent increase terms' }).click()
  await expect(page).toHaveURL(TENANCY_PAGE)
}

export type IncreaseTerms = {
  /** The month's English name; the tenancy's start month otherwise. */
  reviewMonth?: string
  /** As typed; the year after the tenancy's start otherwise. */
  firstYear?: string
} & (
  | {
      method: 'Index'
      /** The reference month's English name and year. */
      month: string
      year: string
      /** As typed; Statistics Finland's figure otherwise. */
      figure?: string
      /** As typed; the reference month's rent otherwise. */
      rent?: string
    }
  | { method: 'Percentage'; percentage: string }
  | { method: 'Other' }
)

/** Sets the terms from the Tenancy page and lands back on it. */
export async function setIncreaseTerms(page: Page, terms: IncreaseTerms) {
  await openIncreaseTerms(page)
  if (terms.reviewMonth !== undefined) {
    await page
      .getByRole('combobox', { name: 'Review month' })
      .selectOption(terms.reviewMonth)
  }
  if (terms.firstYear !== undefined) {
    await page
      .getByRole('textbox', { name: 'First review year' })
      .fill(terms.firstYear)
  }
  await page.getByRole('button', { name: terms.method, exact: true }).click()
  if (terms.method === 'Index') {
    await chooseReferenceMonth(page, terms.month, terms.year)
    if (terms.figure !== undefined) {
      await page
        .getByRole('textbox', { name: 'Point figure' })
        .fill(terms.figure)
    }
    if (terms.rent !== undefined) {
      await page
        .getByRole('textbox', { name: 'Reference rent' })
        .fill(terms.rent)
    }
  } else if (terms.method === 'Percentage') {
    await page
      .getByRole('textbox', { name: 'Yearly increase (%)' })
      .fill(terms.percentage)
  }
  await saveIncreaseTerms(page)
}
