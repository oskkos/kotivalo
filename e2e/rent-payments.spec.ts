import { expect, test, type Page } from '@playwright/test'
import {
  currentTenancyId,
  openMarkYear,
  openRentMonth,
  openRentPayments,
  recordPayment,
  rentTable,
} from './support/rent-payments'
import { checkAccessibility } from './support/axe'
import { accepted, coOwned, ownerWithFlat } from './support/sharing'
import { waitForHydration } from './support/sign-in'
import { todayInFinland } from './support/data-export'
import {
  addFee,
  addTenant,
  aino,
  changeRent,
  setOccupants,
} from './support/tenancies'

// The tests' language is English, so the app is in English. The month
// used, January 2026, is inside Aino's tenancy and in the past.

test.describe('Recording a rent payment', () => {
  test('A past month defaults to its due date', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    const tenancy = await currentTenancyId(page, id)
    await openRentMonth(page, id, tenancy, '2026-01')

    await page.getByRole('button', { name: 'Add rent payment' }).click()
    await expect(
      page.getByRole('dialog').getByRole('textbox', { name: 'Payment date' }),
    ).toHaveValue('05/01/2026')
  })

  test('A second payment defaults to the missing amount', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    const tenancy = await currentTenancyId(page, id)
    await openRentMonth(page, id, tenancy, '2026-01')

    await recordPayment(page, { amount: '500', paidOn: '04/01/2026' })
    await expect(
      page.getByRole('region', { name: "The month's rent" }),
    ).toContainText('Partly paid')

    await page.getByRole('button', { name: 'Add rent payment' }).click()
    const dialog = page.getByRole('dialog', { name: 'January rent paid' })
    await expect(
      dialog.getByRole('textbox', { name: 'Amount (€)' }),
    ).toHaveValue('390.00')
    await dialog
      .getByRole('textbox', { name: 'Payment date' })
      .fill('20/01/2026')
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByText('Paid 20/01', { exact: true })).toBeVisible()
  })

  test('An invalid amount is refused', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    const tenancy = await currentTenancyId(page, id)
    await openRentMonth(page, id, tenancy, '2026-01')

    await page.getByRole('button', { name: 'Add rent payment' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('textbox', { name: 'Amount (€)' }).fill('0')
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(
      dialog.getByText(
        'Enter the amount in euros, for example 890 or 890.50. It must be between €0.01 and €100,000.',
      ),
    ).toBeVisible()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByText('No payments recorded.')).toBeVisible()
  })
})

test.describe('Deleting a rent payment', () => {
  test('Deleting a wrongly recorded payment', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    const tenancy = await currentTenancyId(page, id)
    await openRentMonth(page, id, tenancy, '2026-01')
    await recordPayment(page, { paidOn: '03/01/2026' })

    await page
      .getByRole('button', {
        name: 'Delete the payment of €890.00, 03/01/2026',
      })
      .click()
    await page
      .getByRole('dialog', { name: 'Delete the payment?' })
      .getByRole('button', { name: 'Delete' })
      .click()

    await expect(page.getByText('No payments recorded.')).toBeVisible()
  })
})

test.describe("The month's rent payments page", () => {
  test('The breakdown of the rent and the fees', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await addFee(page, {
      kind: 'Water charge',
      amount: '22',
      from: '01/03/2025',
    })
    await addFee(page, {
      kind: 'Parking space',
      amount: '15',
      from: '01/03/2025',
    })
    await setOccupants(page, '2', '01/03/2025')
    const tenancy = await currentTenancyId(page, id)
    await openRentMonth(page, id, tenancy, '2026-01')
    await recordPayment(page, { amount: '500' })
    const summary = page.getByRole('region', { name: "The month's rent" })
    await expect(summary).toContainText('Expected€949.00')
    await expect(summary).toContainText('Outstanding€449.00')
    const breakdown = summary.getByRole('list', {
      name: 'Breakdown of the rent and fees',
    })
    await expect(breakdown).toContainText('Rent€890.00')
    await expect(breakdown).toContainText('Water charge · 2 × €22.00€44.00')
    await expect(breakdown).toContainText('Parking space€15.00')
  })

  test('The rent and the fees as one payment', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await addFee(page, {
      kind: 'Parking space',
      amount: '15',
      from: '01/03/2025',
    })
    const tenancy = await currentTenancyId(page, id)
    await openRentMonth(page, id, tenancy, '2026-01')
    await page.getByRole('button', { name: 'Add rent payment' }).click()
    const dialog = page.getByRole('dialog')
    await expect(
      dialog.getByRole('textbox', { name: 'Amount (€)' }),
    ).toHaveValue('905.00')
    await expect(dialog).toContainText(
      'The rent and the fees on top of the rent are recorded as one payment.',
    )
    await dialog.getByRole('button', { name: 'Save' }).click()
    await expect(dialog).toBeHidden()
    await expect(
      page.getByRole('region', { name: "The month's rent" }),
    ).toContainText('Outstanding€0.00')
  })

  test("A discount set from the month's payments page", async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    const tenancy = await currentTenancyId(page, id)
    await openRentMonth(page, id, tenancy, '2026-01')
    await page
      .getByRole('link', { name: 'One-off rent for this month' })
      .click()
    await waitForHydration(page)
    await page.getByRole('textbox', { name: 'Rent for this month' }).fill('600')
    await page
      .getByRole('textbox', { name: 'Note (optional)' })
      .fill('Remontti')
    await page.getByRole('button', { name: 'Save one-off month' }).click()

    // Back on the month's payments page.
    await expect(page).toHaveURL(new RegExp(`/rent/${tenancy}/2026-01$`))
    const summary = page.getByRole('region', { name: "The month's rent" })
    await expect(summary).toContainText('Expected€600.00')
    const breakdown = summary.getByRole('list', {
      name: 'Breakdown of the rent and fees',
    })
    await expect(breakdown).toContainText('€600.00')
    await expect(breakdown).toContainText('One-off month, usually €890.00')
    await expect(breakdown).toContainText('Remontti')
    // The payment form offers the one-off rent.
    await page.getByRole('button', { name: 'Add rent payment' }).click()
    await expect(
      page.getByRole('dialog').getByRole('textbox', { name: 'Amount (€)' }),
    ).toHaveValue('600.00')
  })

  test("The month's payments", async ({ page, browser }) => {
    const { id, jussi } = await accepted(page, browser)
    await addTenant(page, id, aino)
    const tenancy = await currentTenancyId(page, id)
    await openRentMonth(page, id, tenancy, '2026-01')
    await recordPayment(page, { amount: '500', paidOn: '04/01/2026' })

    await jussi.goto(`/properties/${id}/rent/${tenancy}/2026-01`)
    await waitForHydration(jussi)
    await expect(
      jussi.getByRole('heading', { name: 'January rent' }),
    ).toBeVisible()
    await expect(jussi.getByText('Kuusikuja 3 B 12 · Aino')).toBeVisible()
    await expect(jussi.getByText('Due 05/01/2026')).toBeVisible()
    const summary = jussi.getByRole('region', { name: "The month's rent" })
    await expect(summary).toContainText('Partly paid')
    await expect(summary).toContainText('€890.00')
    await expect(summary).toContainText('€500.00')
    await expect(summary).toContainText('€390.00')
    await expect(
      jussi.getByText('Paid 04/01/2026 · recorded by Annika'),
    ).toBeVisible()
  })

  test("A member sees the payments but can't change them", async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser)
    await addTenant(page, id, aino)
    const tenancy = await currentTenancyId(page, id)
    await openRentMonth(page, id, tenancy, '2026-01')
    await recordPayment(page, { paidOn: '03/01/2026' })

    await jussi.goto(`/properties/${id}/rent/${tenancy}/2026-01`)
    await waitForHydration(jussi)
    await expect(
      jussi.getByText('Paid 03/01/2026 · recorded by Annika'),
    ).toBeVisible()
    await expect(
      jussi.getByRole('button', { name: 'Add rent payment' }),
    ).toHaveCount(0)
    await expect(
      jussi.getByRole('button', { name: /Delete the payment/ }),
    ).toHaveCount(0)
    await expect(
      jussi.getByRole('link', { name: 'One-off rent for this month' }),
    ).toHaveCount(0)
  })

  test('The link to an ended tenancy', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, {
      ...aino,
      ending: { by: 'Tenant', noticeDate: '01/11/2025', lastDay: '31/12/2025' },
    })
    await addTenant(page, id, {
      name: 'Mikko Lehtinen',
      start: '01/01/2026',
      rent: '910',
    })
    const href = await page
      .getByRole('region', { name: 'Other tenancies' })
      .getByRole('link', { name: /Aino Koski/ })
      .getAttribute('href')
    const ainoId = /\/tenancy\/([^/]+)$/.exec(href ?? '')?.[1] ?? ''
    await page.goto(`/properties/${id}/tenancy/${ainoId}/fees/new`)
    await waitForHydration(page)
    await page
      .getByRole('button', { name: 'Water charge', exact: true })
      .click()
    await page.getByRole('textbox', { name: /^Amount/ }).fill('22')
    await page.getByRole('textbox', { name: 'Valid from' }).fill('01/03/2025')
    await page.getByRole('button', { name: 'Add fee' }).click()
    await expect(page).toHaveURL(new RegExp(`/tenancy/${ainoId}$`))
    await openRentMonth(page, id, ainoId, '2025-12')
    await page
      .getByRole('link', { name: 'The fees on the tenancy page' })
      .click()
    await expect(page).toHaveURL(new RegExp(`/tenancy/${ainoId}$`))
    await expect(
      page.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
  })
})

// Years relative to today, so the tests don't age: last year's October to
// December are in the past and among the months not fully paid.
const thisYear = new Date().getFullYear()
const lastYear = String(thisYear - 1)

test.describe('The rent payments page', () => {
  const fromOctober = {
    ...aino,
    contractMade: `01/09/${lastYear}`,
    start: `01/10/${lastYear}`,
  }

  test('Months newest first with their statuses', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, fromOctober)
    const tenancy = await currentTenancyId(page, id)
    await openRentMonth(page, id, tenancy, `${lastYear}-10`)
    await recordPayment(page, { paidOn: `03/10/${lastYear}` })
    await openRentMonth(page, id, tenancy, `${lastYear}-12`)
    await recordPayment(page, { amount: '500', paidOn: `04/12/${lastYear}` })

    await page.goto(`/properties/${id}/rent?year=${lastYear}`)
    await waitForHydration(page)
    const months = page
      .getByRole('list', { name: 'Months' })
      .getByRole('listitem')
    await expect(months).toHaveCount(3)
    await expect(months.nth(0)).toContainText('December')
    await expect(months.nth(0)).toContainText('Partly paid')
    await expect(months.nth(1)).toContainText('November')
    await expect(months.nth(1)).toContainText('Late')
    await expect(months.nth(2)).toContainText('October')
    await expect(months.nth(2)).toContainText('Paid')
    await expect(page.getByRole('note')).toContainText(
      `November ${lastYear}, December ${lastYear}`,
    )

    await months.nth(0).getByRole('link').click()
    await expect(
      page.getByRole('heading', { name: 'December rent' }),
    ).toBeVisible()

    await page.getByRole('button', { name: 'Back to rent payments' }).click()
    await expect(page).toHaveURL(new RegExp(`/rent\\?year=${lastYear}$`))
    await expect(
      page.getByRole('button', { name: lastYear, exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  test('A month not due yet gives its due date once', async ({ page }) => {
    const [year, month] = todayInFinland().split('-')
    // Due day 31 falls on the month's last day, so this month is never late.
    const lastDay = new Date(Date.UTC(Number(year), Number(month), 0))
      .getUTCDate()
      .toString()
    const id = await ownerWithFlat(page)
    await addTenant(page, id, {
      ...aino,
      contractMade: `01/${month}/${year}`,
      start: `01/${month}/${year}`,
      dueDay: '31',
    })
    await page.goto(`/properties/${id}/rent?year=${year}`)
    await waitForHydration(page)
    const current = page
      .getByRole('list', { name: 'Months' })
      .getByRole('listitem')
      .first()
    await expect(current).toContainText(`Due ${lastDay}/`)
    await expect(current).toContainText('€890.00 · no payments recorded')
    // The due date is in the chip only.
    await expect(current.getByText(`${lastDay}/`)).toHaveCount(1)
  })

  test('Rent is received in the year it is paid', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, fromOctober)
    const tenancy = await currentTenancyId(page, id)
    await openRentMonth(page, id, tenancy, `${lastYear}-12`)
    // 1 January is never in the future.
    await recordPayment(page, { paidOn: `01/01/${String(thisYear)}` })

    await page.goto(`/properties/${id}/rent?year=${String(thisYear)}`)
    await waitForHydration(page)
    await expect(
      page.getByRole('region', {
        name: `Rent received in ${String(thisYear)}`,
      }),
    ).toContainText('€890.00')

    await page.getByRole('button', { name: lastYear, exact: true }).click()
    await expect(
      page.getByRole('region', { name: `Rent received in ${lastYear}` }),
    ).toContainText('€0.00')
  })

  test('Two tenancies in the same month', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, {
      name: 'Pekka Virtanen',
      contractMade: `01/12/${String(thisYear - 2)}`,
      start: `01/01/${lastYear}`,
      termEnd: `14/10/${lastYear}`,
      rent: '890',
    })
    await addTenant(page, id, { ...fromOctober, start: `15/10/${lastYear}` })

    await page.goto(`/properties/${id}/rent?year=${lastYear}`)
    await waitForHydration(page)
    const october = page
      .getByRole('list', { name: 'Months' })
      .getByRole('listitem')
      .filter({ hasText: 'October' })
    await expect(october).toHaveCount(2)
    await expect(october.nth(0)).toContainText('Aino')
    await expect(october.nth(1)).toContainText('Pekka')
  })

  test('A flat without tenancies', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}/rent`)
    await waitForHydration(page)
    await expect(
      page.getByText('Rent payments are recorded once the flat has a tenant.'),
    ).toBeVisible()
  })
})

test.describe('The rent payments as a table on wide screens', () => {
  test('A phone has the list and the month apart', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, {
      ...aino,
      contractMade: `01/09/${lastYear}`,
      start: `01/10/${lastYear}`,
    })
    await openRentPayments(page, id, lastYear)
    const months = page.getByRole('list', { name: 'Months' })
    await expect(months).toBeVisible()
    await expect(rentTable(page)).toBeHidden()

    await months.getByRole('link').filter({ hasText: 'November' }).click()
    await expect(
      page.getByRole('heading', { name: 'November rent' }),
    ).toBeVisible()
    await expect(months).toBeHidden()
    await expect(rentTable(page)).toBeHidden()
    await expect(
      page.getByRole('button', { name: 'Back to rent payments' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Close' })).toBeHidden()
  })
})

test.describe("Marking a year's rent as paid", () => {
  // A tenancy that has run since the start of 2023: every month of the year is late.
  const since2023 = {
    ...aino,
    contractMade: '01/12/2022',
    start: '01/01/2023',
  }
  const months = (page: Page) =>
    page.getByRole('list', { name: 'Months' }).getByRole('listitem')

  test('Marking a past year as paid', async ({ page }, testInfo) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, { ...since2023, rent: '700' })
    await changeRent(page, '720', '01/06/2023')
    await openRentPayments(page, id, 2023)

    const dialog = await openMarkYear(page, 2023)
    // The rent changed in June: each month has its own.
    await expect(dialog.getByRole('listitem')).toHaveText([
      /^January\s*€700\.00$/,
      /^February\s*€700\.00$/,
      /^March\s*€700\.00$/,
      /^April\s*€700\.00$/,
      /^May\s*€700\.00$/,
      /^June\s*€720\.00$/,
      /^July\s*€720\.00$/,
      /^August\s*€720\.00$/,
      /^September\s*€720\.00$/,
      /^October\s*€720\.00$/,
      /^November\s*€720\.00$/,
      /^December\s*€720\.00$/,
    ])
    await expect(dialog).toContainText(/Total\s*€8,540\.00/)
    await checkAccessibility(page, testInfo, 'mark a year as paid')
    await dialog.getByRole('button', { name: 'Save payments' }).click()
    await expect(dialog).toBeHidden()

    await expect(months(page)).toHaveCount(12)
    await expect(months(page).getByText('Paid', { exact: true })).toHaveCount(
      12,
    )
    await expect(
      page.getByRole('region', { name: 'Rent received in 2023' }),
    ).toContainText('€8,540.00')
    await expect(
      page.getByRole('button', { name: 'Mark rent for 2023 as paid' }),
    ).toHaveCount(0)
  })

  test('Leaving a month out', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, since2023)
    await openRentPayments(page, id, 2023)

    const dialog = await openMarkYear(page, 2023)
    await dialog.getByRole('checkbox', { name: /March/ }).uncheck()
    await expect(dialog).toContainText(/Total\s*€9,790\.00/)
    await dialog.getByRole('button', { name: 'Save payments' }).click()
    await expect(dialog).toBeHidden()

    await expect(months(page).filter({ hasText: 'Late' })).toHaveCount(1)
    await expect(months(page).filter({ hasText: 'March' })).toContainText(
      'Late',
    )
  })

  test('A co-owner recorded a month in between', async ({ page, browser }) => {
    const { id, jussi } = await coOwned(page, browser)
    await addTenant(page, id, since2023)
    const tenancy = await currentTenancyId(page, id)
    await openRentPayments(page, id, 2023)
    const dialog = await openMarkYear(page, 2023)
    await expect(dialog.getByRole('checkbox')).toHaveCount(12)

    await openRentMonth(jussi, id, tenancy, '2023-01')
    await recordPayment(jussi, { paidOn: '05/01/2023' })

    await dialog.getByRole('button', { name: 'Save payments' }).click()
    await expect(dialog.getByRole('alert')).toContainText(
      'The details have changed',
    )
    await expect(dialog.getByRole('checkbox')).toHaveCount(11)
    await expect(dialog.getByRole('checkbox', { name: /January/ })).toHaveCount(
      0,
    )
    await dialog.getByRole('button', { name: 'Save payments' }).click()
    await expect(dialog).toBeHidden()
    await expect(months(page).filter({ hasText: 'Late' })).toHaveCount(0)
  })
})
