// Rent and charges from Playwright, through the app's own forms. The app is
// in English (the browser's language).
import { expect, type Page } from '@playwright/test'
import { waitForHydration } from './sign-in'

export async function openAmounts(page: Page, id: string) {
  await page.goto(`/properties/${id}/amounts`)
  await waitForHydration(page)
}

/**
 * On the Charges page: sets or changes an amount via its form; a
 * financing charge by its name.
 */
export async function setAmount(
  page: Page,
  item: string,
  amount: string,
  from: string,
) {
  await page
    .getByRole('button', { name: new RegExp(`^(Set|Change): ${item}$`) })
    .click()
  await waitForHydration(page)
  await page.getByRole('textbox', { name: /amount/i }).fill(amount)
  await page.getByRole('textbox', { name: 'Valid from' }).fill(from)
  await page.getByRole('button', { name: /^Save/ }).click()
  await expect(
    page.getByRole('heading', { name: 'Charges', exact: true }),
  ).toBeVisible()
}

/** On the Charges page: sets the treatment via its form. */
export async function setTreatment(
  page: Page,
  treatment: string,
  from: string,
) {
  await page
    .getByRole('button', {
      name: /^(Set|Change): Treatment by the housing company$/,
    })
    .click()
  await waitForHydration(page)
  await page.getByRole('button', { name: treatment }).click()
  await page.getByRole('textbox', { name: 'Valid from' }).fill(from)
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(
    page.getByRole('heading', { name: 'Charges', exact: true }),
  ).toBeVisible()
}

/** On the Charges page: adds a financing charge via its form. */
export async function addFinancingCharge(
  page: Page,
  name: string,
  amount: string,
  from: string,
) {
  await page.getByRole('button', { name: 'Add financing charge' }).click()
  await waitForHydration(page)
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.getByRole('textbox', { name: 'Amount (€/month)' }).fill(amount)
  await page.getByRole('textbox', { name: 'Valid from' }).fill(from)
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Charges', exact: true }),
  ).toBeVisible()
}

/**
 * On the Charges page: sets a one-off charge for a month through the form
 * opened with "Add a one-off month"; `charge` is the name on its button
 * ("Maintenance charge" or a financing charge's name).
 */
export async function setOneOffCharge(
  page: Page,
  one: {
    charge: string
    /** The month's English name and year, e.g. `March`, `2026`. */
    month: string
    year: number
    amount: string
    note?: string
  },
) {
  await page.getByRole('button', { name: 'Add a one-off month' }).click()
  await waitForHydration(page)
  await page.getByRole('button', { name: one.charge, exact: true }).click()
  await page.getByRole('combobox', { name: 'Month' }).selectOption(one.month)
  await page
    .getByRole('combobox', { name: 'Year' })
    .selectOption(String(one.year))
  await page
    .getByRole('textbox', { name: 'Amount for this month' })
    .fill(one.amount)
  if (one.note !== undefined) {
    await page.getByRole('textbox', { name: 'Note (optional)' }).fill(one.note)
  }
  await page.getByRole('button', { name: 'Save one-off month' }).click()
  await expect(
    page.getByRole('heading', { name: 'Charges', exact: true }),
  ).toBeVisible()
}
