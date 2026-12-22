import { expect, test, type Page } from '@playwright/test'
import {
  addFinancingCharge,
  openAmounts,
  setAmount,
  setOneOffCharge,
  setTreatment,
} from './support/amounts'
import { checkAccessibility } from './support/axe'
import { ledgerMonth, ledgerYear, openLedger } from './support/ledger'
import {
  currentTenancyId,
  openRentMonth,
  recordPayment,
} from './support/rent-payments'
import { accepted, ownerWithFlat } from './support/sharing'
import { waitForHydration } from './support/sign-in'
import { addTenant } from './support/tenancies'
import { logEntry } from './support/transactions'
import { addUsageCharge } from './support/usage-charges'

// The browser's language is English, so the app is in English. The amounts
// start from last year, so the tests don't age.
const now = new Date()
const thisYear = now.getFullYear()
const lastYear = thisYear - 1

const money = (cents: number): string =>
  new Intl.NumberFormat('en-FI', { style: 'currency', currency: 'EUR' }).format(
    cents / 100,
  )
const monthName = (index: number) =>
  new Intl.DateTimeFormat('en-FI', { month: 'long', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2026, index, 1)),
  )

/**
 * Annika's flat: the maintenance charge 214 € from January last year, Aino
 * Koski's tenancy from March last year, March's rent of 890 € paid on the
 * 3rd, and an insurance entry of 240 € on 10 May.
 */
async function flatWithLedger(page: Page, flat?: string) {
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

test.describe('The income and costs page', () => {
  test('A month on the income and costs page', async ({ page }, testInfo) => {
    const { id } = await flatWithLedger(page)
    await openLedger(page, id, lastYear)

    const march = ledgerMonth(page, 'March')
    await expect(march).toContainText('Aino Koski')
    await expect(march).toContainText(`Maintenance charge`)
    await expect(march).toContainText('Calculated')
    await expect(march).toContainText(`Income${money(89000)}`)
    await expect(march).toContainText(`Costs${money(21400)}`)
    await expect(march).toContainText(`Net result${money(67600)}`)
    await expect(ledgerMonth(page, 'January')).toContainText('Vacant')
    await expect(march).not.toContainText('Vacant')

    const year = ledgerYear(page, lastYear)
    await expect(year).toContainText(`Income${money(89000)}`)
    await expect(year).toContainText(`Costs${money(12 * 21400 + 24000)}`)
    await checkAccessibility(page, testInfo, 'income and costs')
  })

  test('Each row opens its source', async ({ page, browser }) => {
    const { id, jussi } = await accepted(page, browser)
    const { tenancy } = await flatWithLedger(page, id)
    await addUsageCharge(page, id, {
      kind: 'Water charge',
      amount: '22',
      from: `01/01/${String(lastYear)}`,
    })

    // Jussi is a member: the rows open their pages, not the one-off forms.
    await openLedger(jussi, id, lastYear)
    await ledgerMonth(jussi, 'March')
      .getByRole('link', { name: /Aino Koski/ })
      .click()
    await expect(jussi).toHaveURL(
      `/properties/${id}/rent/${tenancy}/${String(lastYear)}-03`,
    )

    await openLedger(jussi, id, lastYear)
    await ledgerMonth(jussi, 'May')
      .getByRole('link', { name: /Insurance/ })
      .click()
    await expect(jussi).toHaveURL(
      new RegExp(`/properties/${id}/transactions/[^/]+$`),
    )

    await openLedger(jussi, id, lastYear)
    await ledgerMonth(jussi, 'March')
      .getByRole('link', { name: /Maintenance charge/ })
      .click()
    await expect(jussi).toHaveURL(
      `/properties/${id}/charges?year=${String(lastYear)}`,
    )

    await openLedger(jussi, id, lastYear)
    await ledgerMonth(jussi, 'March')
      .getByRole('link', { name: /Water charge/ })
      .click()
    await expect(jussi).toHaveURL(
      `/properties/${id}/usage-charges/months?year=${String(lastYear)}`,
    )
  })

  test('An owner sets a one-off month from the income and costs page', async ({
    page,
  }) => {
    const { id } = await flatWithLedger(page)
    await addUsageCharge(page, id, {
      kind: 'Water charge',
      amount: '22',
      from: `01/01/${String(lastYear)}`,
    })
    await openLedger(page, id, lastYear)
    await ledgerMonth(page, 'March')
      .getByRole('link', { name: /Water charge/ })
      .click()
    await expect(page).toHaveURL(/\/usage-charges\/one-off\?/)
    await waitForHydration(page)
    await expect(
      page.getByRole('button', { name: 'Water charge', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('combobox', { name: 'Month' })).toHaveValue(
      '03',
    )
    await expect(page.getByRole('combobox', { name: 'Year' })).toHaveValue(
      String(lastYear),
    )
    await expect(
      page.getByRole('link', { name: 'Open usage charges' }),
    ).toBeVisible()
    await page
      .getByRole('textbox', { name: 'Amount for this month' })
      .fill('10')
    await page.getByRole('button', { name: 'Save one-off month' }).click()

    await expect(page).toHaveURL(
      `/properties/${id}/ledger?year=${String(lastYear)}`,
    )
    const march = ledgerMonth(page, 'March')
    await expect(march).toContainText('One-off month')
    await expect(march).toContainText(money(1000))
    await expect(march).toContainText(`Costs${money(22400)}`)
  })

  test('A one-off charge opens filled in from the income and costs page', async ({
    page,
  }) => {
    const { id } = await flatWithLedger(page)
    await openAmounts(page, id)
    await setOneOffCharge(page, {
      charge: 'Maintenance charge',
      month: 'March',
      year: lastYear,
      amount: '0',
      note: 'Vastikevapaa kuukausi',
    })
    await openLedger(page, id, lastYear)
    await ledgerMonth(page, 'March')
      .getByRole('link', { name: /Maintenance charge/ })
      .click()
    await expect(page).toHaveURL(/\/amounts\/one-off\?/)
    await waitForHydration(page)
    await expect(
      page.getByRole('textbox', { name: 'Amount for this month' }),
    ).toHaveValue('0.00')
    await expect(
      page.getByRole('textbox', { name: 'Note (optional)' }),
    ).toHaveValue('Vastikevapaa kuukausi')
    await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Open charges' })).toBeVisible()

    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page).toHaveURL(
      `/properties/${id}/ledger?year=${String(lastYear)}`,
    )
  })

  test('Choosing a year on the income and costs page', async ({ page }) => {
    const { id } = await flatWithLedger(page)
    await openLedger(page, id)

    await expect(ledgerYear(page, thisYear)).toBeVisible()
    await expect(
      page.getByRole('list', { name: 'Months' }).getByRole('heading').first(),
    ).toHaveText(monthName(now.getMonth()))

    await page.getByRole('button', { name: String(lastYear) }).click()
    await expect(ledgerYear(page, lastYear)).toBeVisible()
    await expect(
      page.getByRole('list', { name: 'Months' }).getByRole('heading').first(),
    ).toHaveText('December')
  })
})

test.describe('What the income and costs page leaves out of the costs', () => {
  test('A capitalised financing charge on the income and costs page', async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await openAmounts(page, id)
    const january = `01/01/${String(lastYear)}`
    await setAmount(page, 'Maintenance charge', '214', january)
    await addFinancingCharge(page, 'Putkiremontti', '60.50', january)
    await setTreatment(page, 'Placed in reserve', january)
    await openLedger(page, id, lastYear)

    const march = ledgerMonth(page, 'March')
    await expect(march).toContainText('Putkiremontti')
    await expect(march).toContainText('Placed in reserve')
    await expect(march).toContainText(`Costs${money(21400)}`)
    const year = ledgerYear(page, lastYear)
    await expect(year).toContainText(`Costs${money(12 * 21400)}`)
    await expect(year).toContainText(
      `Financing charges placed in reserve${money(12 * 6050)}`,
    )
  })
})
