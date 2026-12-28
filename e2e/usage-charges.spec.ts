import { expect, test } from '@playwright/test'
import { accepted, ownerWithFlat } from './support/sharing'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'
import {
  addTenancyGap,
  addTenant,
  aino,
  setOccupants,
} from './support/tenancies'
import { logEntry } from './support/transactions'
import {
  addUsageCharge,
  openUsageCharge,
  openUsageCharges,
  setOneOffUsageCharge,
} from './support/usage-charges'

// The browser's language is English, so the app is in English. The flat is
// owned since 2022 and Aino's tenancy runs from 1 March 2025.

const nextYear = String(new Date().getFullYear() + 1)
const list = (page: import('@playwright/test').Page) =>
  page.getByRole('list', { name: 'Usage charges' })

test.describe('The usage charges page', () => {
  test('The usage charges in effect today', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await setOccupants(page, '2', '01/03/2025')
    await addUsageCharge(page, id, {
      kind: 'Water charge',
      amount: '22',
      from: '01/01/2026',
    })
    await addUsageCharge(page, id, {
      kind: 'Parking space',
      amount: '15',
      from: '01/02/2026',
    })
    await expect(list(page)).toContainText('€44.00/month')
    await expect(list(page)).toContainText(
      '€22.00/occupant/month · 2 occupants',
    )
    await expect(list(page)).toContainText('From 01/02/2026')
    await expect(
      page.getByRole('link', { name: 'Add a usage charge' }),
    ).toBeVisible()
  })

  test('A flat without usage charges', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openUsageCharges(page, id)
    await expect(
      page.getByText('The flat has no usage charges.').first(),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Add a usage charge' }),
    ).toBeVisible()
  })

  test("A member sees the usage charges but can't change them", async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser)
    await addUsageCharge(page, id, {
      kind: 'Sauna',
      amount: '12',
      from: '01/01/2026',
    })
    await setOneOffUsageCharge(page, {
      charge: 'Sauna',
      month: 'March',
      year: 2026,
      amount: '0',
      note: 'Sauna kiinni',
    })
    await openUsageCharges(jussi, id)
    await expect(
      jussi.getByRole('list', { name: 'Usage charges' }),
    ).toContainText('Sauna')
    const card = jussi.getByRole('region', { name: 'One-off months' })
    await expect(card).toContainText('March 2026')
    await expect(card).toContainText('Sauna kiinni')
    await expect(card.getByRole('link')).toHaveCount(0)
    await expect(
      jussi.getByRole('link', { name: 'Add a one-off month' }),
    ).toHaveCount(0)
    await expect(
      jussi.getByRole('link', { name: 'Add a usage charge' }),
    ).toHaveCount(0)
    await expect(
      jussi.getByRole('link', { name: /Change the usage charge/ }),
    ).toHaveCount(0)
  })

  test("Another user can't open the usage charges page", async ({
    page,
    browser,
  }) => {
    const id = await ownerWithFlat(page)
    const other = await browser.newPage()
    await signIn(other, uniqueEmail('muu'), 'Matti')
    await other.goto(`/properties/${id}/usage-charges`)
    await expect(other.getByText(/not found/i).first()).toBeVisible()
  })

  test('The one-off months of the usage charges', async ({ page }) => {
    const id = await flatWithWater(page)
    await addUsageCharge(page, id, {
      kind: 'Parking space',
      amount: '15',
      from: `01/01/${String(lastYear)}`,
    })
    await setOneOffUsageCharge(page, {
      charge: 'Water charge',
      month: 'March',
      year: lastYear,
      amount: '10',
      note: 'Hyvitys',
    })
    await setOneOffUsageCharge(page, {
      charge: 'Parking space',
      month: 'May',
      year: lastYear,
      amount: '0',
    })
    const rows = page
      .getByRole('region', { name: 'One-off months' })
      .getByRole('listitem')
    await expect(rows).toHaveCount(2)
    await expect(rows.first()).toContainText(
      `Parking space · May ${String(lastYear)}`,
    )
    await expect(rows.first()).toContainText('usually €15.00')
    await expect(rows.nth(1)).toContainText(
      `Water charge · March ${String(lastYear)}`,
    )
    await expect(rows.nth(1)).toContainText('Hyvitys')
    await expect(list(page)).toContainText('€44.00/month')
  })
})

test.describe('Adding a usage charge', () => {
  test('Adding the water charge per occupant', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await setOccupants(page, '2', '01/03/2025')
    await page.goto(`/properties/${id}/usage-charges/new`)
    await waitForHydration(page)
    await page.getByRole('textbox', { name: /^Amount/ }).fill('22')
    await expect(
      page.getByText('This month €44.00/month (2 occupants)'),
    ).toBeVisible()
    await expect(
      page.getByText(
        /In the year summary: Maintenance charges and water charges/,
      ),
    ).toBeVisible()
    await page.getByRole('textbox', { name: 'Valid from' }).fill('01/01/2026')
    await page.getByRole('button', { name: 'Add a usage charge' }).click()
    await expect(page).toHaveURL(/\/usage-charges$/)
    await expect(list(page)).toContainText('Water charge')
    await expect(list(page)).toContainText('€44.00/month')
  })

  test('Adding a charge like an ended one', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addUsageCharge(page, id, {
      kind: 'Other',
      description: 'Telia netti',
      amount: '13,14',
      from: '01/01/2025',
    })
    await openUsageCharge(page, 'Telia netti')
    await page.getByRole('button', { name: 'Ending' }).click()
    await page
      .getByRole('textbox', { name: 'No longer collected from' })
      .fill('01/12/2025')
    await page.getByRole('button', { name: 'Save change' }).click()
    await expect(page).toHaveURL(/\/usage-charges$/)
    await page.goto(`/properties/${id}/usage-charges/new`)
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Other', exact: true }).click()
    await page.getByRole('textbox', { name: 'Description' }).fill('telia netti')
    await expect(
      page.getByText(/Telia netti ended on 30\/11\/2025/),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Change the usage charge: Telia netti' }),
    ).toBeVisible()
    await page.getByRole('textbox', { name: /^Amount/ }).fill('13,99')
    await page.getByRole('textbox', { name: 'Valid from' }).fill('01/12/2025')
    await page.getByRole('button', { name: 'Add a usage charge' }).click()
    await expect(page).toHaveURL(/\/usage-charges$/)
    await expect(list(page)).toContainText('€13.99/month')
  })

  test('Other with a description', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addUsageCharge(page, id, {
      kind: 'Other',
      description: 'Laundry room',
      amount: '10',
      from: '01/01/2026',
    })
    await expect(list(page)).toContainText('Laundry room')
    await expect(list(page)).toContainText('€10.00/month')
  })
})

test.describe('Changing a usage charge', () => {
  test('Raising the water charge from next year', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addUsageCharge(page, id, {
      kind: 'Water charge',
      amount: '22',
      from: '01/01/2026',
    })
    await openUsageCharge(page, 'Water charge')
    await page.getByRole('textbox', { name: /^Amount/ }).fill('24')
    await page
      .getByRole('textbox', { name: 'Valid from' })
      .fill(`01/01/${nextYear}`)
    await page.getByRole('button', { name: 'Save change' }).click()
    await expect(page).toHaveURL(/\/usage-charges$/)
    await expect(list(page)).toContainText(
      `From 01/01/${nextYear}: €24.00/occupant/month`,
    )
  })

  test('Ending a parking space', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addUsageCharge(page, id, {
      kind: 'Parking space',
      amount: '15',
      from: '01/02/2026',
    })
    await openUsageCharge(page, 'Parking space')
    await page.getByRole('button', { name: 'Ending' }).click()
    await page
      .getByRole('textbox', { name: 'No longer collected from' })
      .fill(`01/03/${nextYear}`)
    await page.getByRole('button', { name: 'Save change' }).click()
    await expect(page).toHaveURL(/\/usage-charges$/)
    await expect(list(page)).toContainText(
      `From 01/03/${nextYear}: €0.00/month`,
    )
  })

  test('The ending asks for the first month without the charge', async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await addUsageCharge(page, id, {
      kind: 'Parking space',
      amount: '15',
      from: '01/02/2026',
    })
    await openUsageCharge(page, 'Parking space')
    await page.getByRole('button', { name: 'Ending' }).click()
    await expect(
      page.getByRole('textbox', { name: 'No longer collected from' }),
    ).toBeVisible()
    await expect(
      page.getByText(
        /The usage charge is not collected from the chosen month on/,
      ),
    ).toBeVisible()
  })

  test('A new amount says the history is kept', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addUsageCharge(page, id, {
      kind: 'Water charge',
      amount: '22',
      from: '01/01/2026',
    })
    await openUsageCharge(page, 'Water charge')
    await expect(
      page.getByText(/continues the usage charge with the new amount/),
    ).toBeVisible()
  })

  test('An ended usage charge is listed apart', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addUsageCharge(page, id, {
      kind: 'Sauna',
      amount: '12',
      from: '01/03/2025',
    })
    await openUsageCharge(page, 'Sauna')
    await page.getByRole('button', { name: 'Ending' }).click()
    await page
      .getByRole('textbox', { name: 'No longer collected from' })
      .fill('01/06/2026')
    await page.getByRole('button', { name: 'Save change' }).click()
    await expect(page).toHaveURL(/\/usage-charges$/)
    const ended = page.getByRole('region', { name: 'Ended usage charges' })
    await expect(ended).toContainText('Sauna')
    await expect(ended).toContainText('Ended 31/05/2026')
  })
})

test.describe('Undoing the latest usage charge change', () => {
  test('Undoing a usage charge increase', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addUsageCharge(page, id, {
      kind: 'Water charge',
      amount: '22',
      from: '01/01/2026',
    })
    await openUsageCharge(page, 'Water charge')
    await page.getByRole('textbox', { name: /^Amount/ }).fill('24')
    await page
      .getByRole('textbox', { name: 'Valid from' })
      .fill(`01/01/${nextYear}`)
    await page.getByRole('button', { name: 'Save change' }).click()
    await expect(page).toHaveURL(/\/usage-charges$/)
    await openUsageCharge(page, 'Water charge')
    await page.getByRole('button', { name: 'Undo the latest change' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('€22.00')
    await dialog.getByRole('button', { name: 'Undo change' }).click()
    await expect(page).toHaveURL(/\/usage-charges$/)
    await expect(list(page)).not.toContainText(`From 01/01/${nextYear}`)
  })

  test('Undoing the only amount removes the usage charge', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addUsageCharge(page, id, {
      kind: 'Sauna',
      amount: '12',
      from: '01/01/2026',
    })
    await openUsageCharge(page, 'Sauna')
    await page.getByRole('button', { name: 'Undo the latest change' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Undo change' })
      .click()
    await expect(page).toHaveURL(/\/usage-charges$/)
    await expect(
      page.getByText('The flat has no usage charges.').first(),
    ).toBeVisible()
  })
})

test.describe('Water charge entries are warned about', () => {
  test('Water charge entries after the start are warned about', async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    for (const date of ['20/01/2026', '20/02/2026']) {
      await logEntry(page, id, {
        type: 'Expense',
        category: 'Water charges to the housing company',
        amount: '44',
        date,
      })
    }
    await page.goto(`/properties/${id}/usage-charges/new`)
    await waitForHydration(page)
    await page.getByRole('textbox', { name: 'Valid from' }).fill('01/01/2026')
    await expect(
      page.getByText(
        'Water charge entries from 01/01/2026: 2, €88.00 in all.',
        {
          exact: false,
        },
      ),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Open the entries' }),
    ).toHaveAttribute('href', `/properties/${id}/transactions`)
  })
})

test.describe('The usage charges by month page', () => {
  test("The current year's usage charges by month", async ({ page }) => {
    const id = await ownerWithFlat(page)
    const year = new Date().getFullYear()
    await addUsageCharge(page, id, {
      kind: 'Parking space',
      amount: '15',
      from: `01/01/${String(year)}`,
    })
    await page.goto(`/properties/${id}/usage-charges/months`)
    await waitForHydration(page)
    const months = new Date().getMonth() + 1
    const total = page.getByRole('region', {
      name: `Usage charges in ${String(year)}`,
    })
    await expect(total).toContainText(`€${String(15 * months)}.00`)
    await expect(total).toContainText('Parking space')
    await expect(
      page.getByRole('list', { name: 'Months' }).getByRole('listitem'),
    ).toHaveCount(months)
  })

  test('Vacant months by month', async ({ page }) => {
    const id = await ownerWithFlat(page)
    const year = String(new Date().getFullYear() - 1)
    await addTenancyGap(page, id, Number(year))
    await addUsageCharge(page, id, {
      kind: 'Parking space',
      amount: '15',
      from: `01/01/${year}`,
    })
    await page.goto(`/properties/${id}/usage-charges/months?year=${year}`)
    await waitForHydration(page)

    const row = (name: string) =>
      page
        .getByRole('list', { name: 'Months' })
        .getByRole('listitem')
        .filter({ hasText: name })
    for (const name of ['April', 'May']) {
      await expect(row(name)).toContainText('Vacant')
    }
    for (const name of ['March', 'June']) {
      await expect(row(name)).not.toContainText('Vacant')
    }
    await expect(
      page.getByText(
        'Vacant: no tenancy was in force on any day of the month.',
      ),
    ).toBeVisible()
  })

  test('An ended usage charge is not listed at 0', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addUsageCharge(page, id, {
      kind: 'Sauna',
      amount: '12',
      from: '01/03/2025',
    })
    await openUsageCharge(page, 'Sauna')
    await page.getByRole('button', { name: 'Ending' }).click()
    await page
      .getByRole('textbox', { name: 'No longer collected from' })
      .fill('01/06/2025')
    await page.getByRole('button', { name: 'Save change' }).click()
    await expect(page).toHaveURL(/\/usage-charges$/)
    await addUsageCharge(page, id, {
      kind: 'Parking space',
      amount: '15',
      from: '01/01/2025',
    })
    await page.goto(`/properties/${id}/usage-charges/months`)
    await waitForHydration(page)
    const months = page.getByRole('list', { name: 'Months' })
    await expect(months).not.toContainText('Sauna €0.00')
    await expect(months).not.toContainText('€0.00')
    await page.getByRole('button', { name: '2025', exact: true }).click()
    await expect(months).toContainText('Sauna ended')
  })

  test('A year without usage charges by month', async ({ page }) => {
    const id = await ownerWithFlat(page)
    const year = new Date().getFullYear()
    const lastYear = String(year - 1)
    await addUsageCharge(page, id, {
      kind: 'Sauna',
      amount: '12',
      from: `01/01/${lastYear}`,
    })
    await openUsageCharge(page, 'Sauna')
    await page.getByRole('button', { name: 'Ending' }).click()
    await page
      .getByRole('textbox', { name: 'No longer collected from' })
      .fill(`01/12/${lastYear}`)
    await page.getByRole('button', { name: 'Save change' }).click()
    await expect(page).toHaveURL(/\/usage-charges$/)
    await page.goto(`/properties/${id}/usage-charges/months`)
    await waitForHydration(page)
    await expect(
      page.getByText(`There are no usage charges in ${String(year)}.`),
    ).toBeVisible()
    await expect(page.getByRole('list', { name: 'Months' })).toHaveCount(0)
  })

  test('A member sees the usage charges by month', async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser)
    await addUsageCharge(page, id, {
      kind: 'Sauna',
      amount: '12',
      from: '01/01/2026',
    })
    await jussi.goto(`/properties/${id}/usage-charges/months`)
    await expect(jussi.getByRole('list', { name: 'Months' })).toContainText(
      'Sauna',
    )
  })

  test('A flat without usage charges by month', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}/usage-charges/months`)
    await waitForHydration(page)
    await page.getByRole('link', { name: 'Add usage charges' }).click()
    await expect(page).toHaveURL(/\/usage-charges$/)
  })
})

const lastYear = new Date().getFullYear() - 1

/** Aino with two occupants and the water charge, from the start of last year. */
async function flatWithWater(page: import('@playwright/test').Page) {
  const id = await ownerWithFlat(page)
  await addTenant(page, id, aino)
  await setOccupants(page, '2', '01/03/2025')
  await addUsageCharge(page, id, {
    kind: 'Water charge',
    amount: '22',
    from: `01/01/${String(lastYear)}`,
  })
  return id
}

test.describe('A one-off usage charge for a month', () => {
  test('A credited water month', async ({ page }) => {
    const id = await flatWithWater(page)
    await openUsageCharges(page, id)
    await page.getByRole('link', { name: 'Add a one-off month' }).click()
    await waitForHydration(page)
    await page.getByRole('combobox', { name: 'Month' }).selectOption('March')
    await page
      .getByRole('combobox', { name: 'Year' })
      .selectOption(String(lastYear))
    await expect(page.getByText('usually €44.00')).toBeVisible()
    await expect(page.getByText('2 × €22.00')).toBeVisible()
    await page
      .getByRole('textbox', { name: 'Amount for this month' })
      .fill('10')
    await expect(page.getByRole('status')).toContainText('-€34.00')
    await page.getByRole('textbox', { name: 'Note (optional)' }).fill('Hyvitys')
    await page.getByRole('button', { name: 'Save one-off month' }).click()
    await expect(page).toHaveURL(/\/usage-charges$/)
    const card = page.getByRole('region', { name: 'One-off months' })
    await expect(card).toContainText(`Water charge · March ${String(lastYear)}`)
    await expect(card).toContainText('€10.00')
    await expect(card).toContainText('usually €44.00')
    await expect(card).toContainText('Hyvitys')
    // The periods are the same: the charge in effect still shows €44.00.
    await expect(list(page)).toContainText('€44.00/month')
  })
})

test.describe('Removing a one-off usage charge', () => {
  test('Removing a credited water month', async ({ page }) => {
    const id = await flatWithWater(page)
    await openUsageCharges(page, id)
    await setOneOffUsageCharge(page, {
      charge: 'Water charge',
      month: 'March',
      year: lastYear,
      amount: '10',
      note: 'Hyvitys',
    })
    await page
      .getByRole('region', { name: 'One-off months' })
      .getByRole('link', { name: /March/ })
      .click()
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Remove' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText(
      `March ${String(lastYear)}: the amount goes back to €44.00.`,
    )
    await dialog.getByRole('button', { name: 'Remove' }).click()
    await expect(page).toHaveURL(/\/usage-charges$/)
    await expect(
      page
        .getByRole('region', { name: 'One-off months' })
        .getByText('No one-off months.'),
    ).toBeVisible()
    await page.goto(
      `/properties/${id}/usage-charges/months?year=${String(lastYear)}`,
    )
    await waitForHydration(page)
    await expect(
      page
        .getByRole('list', { name: 'Months' })
        .getByRole('listitem')
        .filter({ hasText: 'March' }),
    ).toContainText('Water charge 2 × €22.00')
  })
})

test.describe('The usage charges and their months on one page on wide screens', () => {
  test('A phone has the usage charges and the months apart', async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await addUsageCharge(page, id, {
      kind: 'Water charge',
      amount: '22',
      from: `01/10/${String(new Date().getFullYear() - 1)}`,
    })
    const months = page.getByRole('list', { name: 'Months' })
    const charges = page.getByRole('list', {
      name: 'Usage charges',
      exact: true,
    })
    const title = (name: string) =>
      page.getByRole('heading', { level: 1, name, exact: true })
    const add = page.getByRole('link', { name: 'Add a usage charge' })
    await openUsageCharges(page, id)
    await expect(title('Usage charges')).toBeVisible()
    await expect(charges).toBeVisible()
    await expect(add).toHaveCount(1)
    await expect(months).toBeHidden()

    await page.goto(`/properties/${id}/usage-charges/months`)
    await expect(title('Usage charges by month')).toBeVisible()
    await expect(title('Usage charges')).toBeHidden()
    await expect(months).toBeVisible()
    await expect(charges).toBeHidden()
    await expect(
      page.getByRole('region', { name: 'Usage charges by month' }),
    ).toBeHidden()
    await expect(add).toBeHidden()
  })
})
