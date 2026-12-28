import { expect, test, type Page } from '@playwright/test'
import { addFlat, flatId, kuusikuja } from './support/flats'
import { signIn, uniqueEmail } from './support/sign-in'
import { setPlus } from './support/plus'
import { accepted, coOwned } from './support/sharing'
import {
  allFiguresTable,
  category,
  chooseFlat,
  flatButton,
  flatWithRent,
  incomeAndCosts,
  monthAgo,
  netResult,
  openStatistics,
  openTable,
  recordRecentRent,
  rentAndCharges,
  showYears,
} from './support/statistics'
import { setOneOffRent } from './support/tenancies'
import { todayInFinland } from './support/data-export'
import { logEntry } from './support/transactions'
import { holderButton, chooseHolder } from './support/year-summary'
import { addFinancingCharge, openAmounts, setAmount } from './support/amounts'
import { addUsageCharge } from './support/usage-charges'

// The browser's language is English, so the app is in English.

const rantatie = {
  ...kuusikuja,
  streetAddress: 'Rantatie 15 C 21',
  postcode: '00150',
  city: 'Helsinki',
}

/** A new owner named Annika with Kotivalo Plus. */
async function plusOwner(page: Page) {
  const email = uniqueEmail('tilasto')
  await signIn(page, email, 'Annika')
  await setPlus(page.request, email)
  return email
}

const bars = (page: Page) => page.getByTestId('net-bar')

/** A range of months as the page writes it: `March–May 2026`. */
function rangeText(from: ReturnType<typeof monthAgo>, to = monthAgo(1)) {
  const first = from.name
  const last = to.name
  if (from.month === to.month) {
    return `${first} ${String(from.year)}`
  }
  return from.year === to.year
    ? `${first}–${last} ${String(to.year)}`
    : `${first} ${String(from.year)}–${last} ${String(to.year)}`
}

test.describe('The statistics page', () => {
  test('The page of a flat with recorded months', async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 3 })
    await openStatistics(page)
    await expect(page.getByTestId('net-sum')).toHaveText('€2,670.00')
    await expect(
      netResult(page).getByRole('img', { name: /^Net result by month/ }),
    ).toBeVisible()
    await expect(
      incomeAndCosts(page).getByRole('img', {
        name: /^Income and costs by month/,
      }),
    ).toBeVisible()
    await expect(category(page, 'Rent payments')).toContainText('€2,670.00')
    await expect(page.getByText('Occupancy rate')).toBeVisible()
    await expect(page.getByText('Costs as a share of income')).toBeVisible()
    await expect(
      rentAndCharges(page).getByRole('img', {
        name: /^Rent and charges a month/,
      }),
    ).toBeVisible()
  })

  test('The period under the view choice', async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 3 })
    await openStatistics(page)
    // The statistics start three months back, so both views cover them all.
    const period = page.getByTestId('statistics-period')
    await expect(period).toHaveText(rangeText(monthAgo(3)))
    await expect(
      page.getByRole('group', { name: 'View' }),
    ).toHaveAccessibleDescription(rangeText(monthAgo(3)))
    await showYears(page)
    await expect(period).toHaveText(rangeText(monthAgo(3)))
    // The card below does not name it again. A year of which only some months
    // count is marked with those months ("2026: … only"), so the match is exact.
    await expect(
      netResult(page).getByRole('img', { name: /^Net result by year/ }),
    ).toBeVisible()
    await expect(
      netResult(page).getByText(rangeText(monthAgo(3)), { exact: true }),
    ).toHaveCount(0)
  })

  test('Nothing recorded yet', async ({ page }) => {
    await plusOwner(page)
    const id = await flatWithRent(page, { months: 0 })
    await openAmounts(page, id)
    await setAmount(page, 'Maintenance charge', '200', monthAgo(1).typed(1))
    await openStatistics(page)
    await expect(
      page.getByRole('heading', { name: 'No figures yet' }),
    ).toBeVisible()
    await expect(page.getByTestId('net-sum')).toHaveCount(0)
    await expect(incomeAndCosts(page)).toHaveCount(0)
    await expect(
      rentAndCharges(page).getByRole('img', {
        name: /^Rent and charges a month/,
      }),
    ).toBeVisible()
  })

  test('A Plus user without flats', async ({ page }) => {
    await plusOwner(page)
    await openStatistics(page)
    await page.getByRole('link', { name: 'Add a flat' }).click()
    await expect(page).toHaveURL('/properties/new')
  })

  test("A co-owner's Plus opens the statistics", async ({ page, browser }) => {
    const { id, jussi } = await coOwned(page, browser, { plus: true })
    await recordRecentRent(page, id, { start: '01/03/2025', months: 2 })
    // Jussi has no Plus, and owns another flat alone.
    await addFlat(jussi, { ...rantatie, ownedSince: '01/01/2025' })
    await openStatistics(jussi)
    // Half of two rents of 890 €.
    await expect(jussi.getByTestId('net-sum')).toHaveText('€890.00')
    const left = jussi.getByRole('region', { name: 'Not in the figures' })
    await expect(left).toContainText('Rantatie 15 C 21')
    await expect(left).toContainText('No Plus subscription covers the flat.')
  })
})

test.describe('Statistics come with Kotivalo Plus', () => {
  test('A free user sees the introduction', async ({ page }) => {
    await signIn(page, uniqueEmail('vapaa'), 'Annika')
    await addFlat(page, { ...kuusikuja, ownedSince: '01/01/2025' })
    await openStatistics(page)
    await expect(
      page.getByRole('heading', { name: 'See how your letting is doing' }),
    ).toBeVisible()
    await expect(
      page.getByText('The statistics come with Kotivalo Plus.'),
    ).toBeVisible()
    await expect(page.getByTestId('net-sum')).toHaveCount(0)
  })
})

test.describe('The net result chart', () => {
  test('Fewer than 12 months', async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 3 })
    await openStatistics(page)
    await expect(bars(page)).toHaveCount(3)
  })

  test('A month below zero', async ({ page }) => {
    await plusOwner(page)
    const id = await flatWithRent(page, { months: 1 })
    await logEntry(page, id, {
      category: 'Improvement',
      amount: '3000',
      date: monthAgo(1).typed(10),
    })
    await openStatistics(page)
    await expect(page.getByTestId('net-bar')).toHaveAttribute(
      'data-negative',
      'true',
    )
    const table = await openTable(netResult(page))
    await expect(table).toContainText(/2,110\.00/)
  })

  test('The years', async ({ page }) => {
    await plusOwner(page)
    const [year, month] = todayInFinland().split('-').map(Number)
    await addFlat(page, {
      ...kuusikuja,
      ownedSince: `01/01/${String(year - 2)}`,
    })
    const id = await flatId(page, kuusikuja.streetAddress)
    // The statistics start two years back.
    await logEntry(page, id, {
      category: 'Insurance',
      amount: '40',
      date: `10/01/${String(year - 2)}`,
    })
    await openStatistics(page)
    await showYears(page)
    await expect(
      netResult(page).getByRole('img', { name: /^Net result by year/ }),
    ).toBeVisible()
    // In January the current year has no full month, so it has no bar.
    const currentYear = Number(month > 1)
    await expect(bars(page)).toHaveCount(2 + currentYear)
    await expect(
      netResult(page).getByText(new RegExp(`^${String(year)}: .* only$`)),
    ).toHaveCount(currentYear)
    // The period is every year shown, from the first month with figures.
    await expect(page.getByTestId('statistics-period')).toContainText(
      String(year - 2),
    )
  })
})

test.describe('Income and costs by category', () => {
  test('A month by category', async ({ page }) => {
    await plusOwner(page)
    const id = await flatWithRent(page, { months: 1 })
    const last = monthAgo(1)
    await openAmounts(page, id)
    await setAmount(page, 'Maintenance charge', '200', last.typed(1))
    await addFinancingCharge(page, 'Putkiremontti', '60', last.typed(1))
    await addUsageCharge(page, id, {
      kind: 'Parking space',
      amount: '25',
      from: last.typed(1),
    })
    await logEntry(page, id, {
      category: 'Annual repair',
      amount: '120',
      date: last.typed(10),
    })
    await logEntry(page, id, {
      category: 'Insurance',
      amount: '15',
      date: last.typed(12),
    })
    await openStatistics(page)
    const section = incomeAndCosts(page)
    await expect(section.getByTestId('income-bar')).toHaveCount(1)
    await expect(section.getByTestId('costs-bar')).toHaveCount(1)
    await expect(section.getByRole('listitem')).toHaveText([
      'Rent payments€890.00',
      'Maintenance charge€200.00',
      'Financing charges€60.00',
      'Usage charges€25.00',
      'Annual repairs€120.00',
      'Other expenses€15.00',
    ])
    await expect(section.getByTestId('costs-sums')).toContainText(
      'Costs€420.00',
    )
  })

  test('A category without amounts is left out', async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 1 })
    await openStatistics(page)
    await expect(category(page, 'Rent payments')).toBeVisible()
    await expect(category(page, 'Improvements')).toHaveCount(0)
    await expect(category(page, 'Usage charges')).toHaveCount(0)
  })

  test('The categories of the years', async ({ page }) => {
    await plusOwner(page)
    const [year, month] = todayInFinland().split('-').map(Number)
    const first = String(year - 2)
    await addFlat(page, { ...kuusikuja, ownedSince: `01/01/${first}` })
    const id = await flatId(page, kuusikuja.streetAddress)
    await logEntry(page, id, {
      category: 'Insurance',
      amount: '40',
      date: `10/01/${first}`,
    })
    await logEntry(page, id, {
      category: 'Improvement',
      amount: '3000',
      date: `10/05/${first}`,
    })
    // In the latest year with a full month.
    await logEntry(page, id, {
      category: 'Insurance',
      amount: '45',
      date: monthAgo(1).typed(10),
    })
    await openStatistics(page)
    await showYears(page)
    const section = incomeAndCosts(page)
    // In January the current year has no full month, so it has no bars.
    const years = 2 + Number(month > 1)
    await expect(section.getByTestId('income-bar')).toHaveCount(years)
    await expect(section.getByTestId('costs-bar')).toHaveCount(years)
    // The current year has only some of its months, also here.
    await expect(
      section.getByText(new RegExp(`^${String(year)}: .* only$`)),
    ).toHaveCount(Number(month > 1))
    // The sums are those of every year shown, the first year's improvement too.
    await expect(category(page, 'Improvements')).toHaveText(
      'Improvements€3,000.00',
    )
    // The two insurances, 40 € in the first year and 45 € in the latest.
    await expect(category(page, 'Other expenses')).toContainText('€85.00')
  })

  test('The categories of one flat', async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 1 })
    const other = await flatWithRent(page, {
      flat: rantatie,
      months: 1,
      rent: '700',
    })
    await logEntry(page, other, {
      category: 'Annual repair',
      amount: '120',
      date: monthAgo(1).typed(10),
    })
    await openStatistics(page)
    await expect(category(page, 'Rent payments')).toContainText('€1,590.00')
    await expect(category(page, 'Annual repairs')).toBeVisible()
    await chooseFlat(page, kuusikuja.streetAddress)
    await expect(category(page, 'Rent payments')).toContainText('€890.00')
    await expect(category(page, 'Annual repairs')).toHaveCount(0)
  })
})

test.describe('The comparison with the period before', () => {
  test('Not enough data to compare', async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 3 })
    await openStatistics(page)
    await expect(page.getByTestId('net-comparison')).toHaveText(
      'The comparison shows once the statistics have data for the whole earlier period.',
    )
  })
})

test.describe('Occupancy rate and costs as a share of income', () => {
  test('a let flat with no costs', async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 2 })
    await openStatistics(page)
    const occupancy = page.getByRole('region', { name: 'Occupancy rate' })
    await expect(occupancy).toContainText('100%')
    const costs = page.getByRole('region', {
      name: 'Costs as a share of income',
    })
    await expect(costs).toContainText('0%')
  })

  test('No income in the period', async ({ page }) => {
    await plusOwner(page)
    await addFlat(page, { ...kuusikuja, ownedSince: monthAgo(3).typed(1) })
    const id = await flatId(page, kuusikuja.streetAddress)
    await logEntry(page, id, {
      category: 'Insurance',
      amount: '40',
      date: monthAgo(1).typed(12),
    })
    await openStatistics(page)
    await expect(page.getByText('The period has no income.')).toBeVisible()
  })
})

test.describe('The rent and charges of a flat over time', () => {
  test('The lines without recorded payments', async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 0 })
    await openStatistics(page)
    await expect(
      rentAndCharges(page).getByRole('img', {
        name: /^Rent and charges a month/,
      }),
    ).toBeVisible()
    await expect(rentAndCharges(page).getByTestId('rent-now')).toContainText(
      '€890.00',
    )
  })

  test("The whole flat's amounts for a co-owner", async ({ page, browser }) => {
    const { id } = await coOwned(page, browser, { plus: true })
    await recordRecentRent(page, id, { start: '01/03/2025', months: 1 })
    await openStatistics(page)
    // Her half of one rent, and the whole flat's rent.
    await expect(page.getByTestId('net-sum')).toHaveText('€445.00')
    await expect(rentAndCharges(page).getByTestId('rent-now')).toContainText(
      '€890.00',
    )
    await expect(
      page.getByText(
        "The amounts are for the whole flat, whoever's figures are shown.",
      ),
    ).toBeVisible()
  })

  test('This month is a one-off month', async ({ page }) => {
    await plusOwner(page)
    const id = await flatWithRent(page, { months: 0 })
    const now = monthAgo(0)
    await page.goto(`/properties/${id}/tenancy`)
    await setOneOffRent(page, {
      month: now.name,
      year: now.year,
      amount: '600',
    })
    await openStatistics(page)
    const rent = rentAndCharges(page).getByTestId('rent-now')
    await expect(rent).toContainText('€600.00')
    await expect(rent).toContainText('One-off month, usually €890.00')
  })

  test('All flats together', async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 1 })
    await flatWithRent(page, { flat: rantatie, months: 1 })
    await openStatistics(page)
    await expect(
      page.getByText('Choose a flat to see its rent and charges over time.'),
    ).toBeVisible()
    await expect(
      page.getByRole('img', { name: /^Rent and charges a month/ }),
    ).toHaveCount(0)
  })
})

test.describe('Choosing whose statistics', () => {
  test("A co-owner's share and the whole flats", async ({ page, browser }) => {
    const { id } = await coOwned(page, browser, { plus: true })
    await recordRecentRent(page, id, { start: '01/03/2025', months: 1 })
    await openStatistics(page)
    await expect(page.getByTestId('net-sum')).toHaveText('€445.00')
    await chooseHolder(page, /All owners' shares/)
    await expect(page).toHaveURL(/person=whole/)
    await expect(page.getByTestId('net-sum')).toHaveText('€890.00')
  })

  test("A member looks at the owner's figures", async ({ page, browser }) => {
    const { id, jussi } = await accepted(page, browser, { plus: true })
    await recordRecentRent(page, id, { start: '12/06/2022', months: 1 })
    await openStatistics(jussi)
    await expect(
      jussi.getByText('The person chosen has had no share in these flats.', {
        exact: false,
      }),
    ).toBeVisible()
    await chooseHolder(jussi, /Annika/)
    await expect(jussi.getByTestId('net-sum')).toHaveText('€890.00')
  })

  test("No selector for a sole owner's statistics", async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 1 })
    await openStatistics(page)
    await expect(holderButton(page)).toHaveCount(0)
  })

  test('An unknown person in the statistics URL', async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 1 })
    await openStatistics(page, '?person=someone-else')
    await expect(page.getByTestId('net-sum')).toHaveText('€890.00')
  })

  test("A flat the user can't see is not in a co-owner's figures", async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await coOwned(page, browser, { plus: true })
    await recordRecentRent(page, id, { start: '01/03/2025', months: 1 })
    await addFlat(jussi, { ...rantatie, ownedSince: '01/01/2025' })
    await openStatistics(page)
    await chooseHolder(page, /Jussi/)
    await expect(page.getByTestId('net-sum')).toHaveText('€445.00')
    await expect(page.getByText('Rantatie 15 C 21')).toHaveCount(0)
  })
})

test.describe('Choosing the flat in the statistics', () => {
  test('One of two flats', async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 1 })
    const id = await flatWithRent(page, {
      flat: rantatie,
      months: 1,
      rent: '700',
    })
    await openStatistics(page)
    await expect(page.getByTestId('net-sum')).toHaveText('€1,590.00')
    await chooseFlat(page, 'Rantatie 15 C 21')
    await expect(page).toHaveURL(new RegExp(`flat=${id}`))
    await expect(page.getByTestId('net-sum')).toHaveText('€700.00')
    await expect(
      rentAndCharges(page).getByRole('img', {
        name: /^Rent and charges a month/,
      }),
    ).toBeVisible()
  })

  test('No flat selector for one flat', async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 1 })
    await openStatistics(page)
    await expect(flatButton(page)).toHaveCount(0)
    await expect(
      rentAndCharges(page).getByRole('img', {
        name: /^Rent and charges a month/,
      }),
    ).toBeVisible()
  })

  test("A flat in the URL that isn't a choice", async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 1 })
    await flatWithRent(page, { flat: rantatie, months: 1, rent: '700' })
    await openStatistics(page, '?flat=someone-elses-flat')
    await expect(page.getByTestId('net-sum')).toHaveText('€1,590.00')
  })
})

test.describe('The figures of a chart as a table', () => {
  test('The net result as a table', async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 1 })
    await openStatistics(page)
    await expect(netResult(page).getByRole('table')).toHaveCount(0)
    const table = await openTable(netResult(page))
    const row = table.getByRole('row').nth(1)
    await expect(row).toContainText('€890.00')
    await expect(row).toContainText('€0.00')
  })

  test('The rent and charges as a table', async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 1 })
    await openStatistics(page)
    const table = await openTable(rentAndCharges(page))
    const since = monthAgo(2)
    await expect(table.getByRole('columnheader').first()).toHaveText('Period')
    await expect(table.getByRole('row').nth(1)).toContainText(
      `From ${since.name} ${String(since.year)}`,
    )
    await expect(table.getByRole('row').nth(1)).toContainText('€890.00')
    await expect(table.getByRole('row').nth(1)).toContainText('No amount')
  })

  test('The income and costs as a table', async ({ page }) => {
    await plusOwner(page)
    const id = await flatWithRent(page, { months: 1 })
    const last = monthAgo(1)
    await openAmounts(page, id)
    await setAmount(page, 'Maintenance charge', '200', last.typed(1))
    await logEntry(page, id, {
      category: 'Annual repair',
      amount: '120',
      date: last.typed(10),
    })
    await openStatistics(page)
    const table = await openTable(incomeAndCosts(page))
    await expect(table.getByRole('columnheader')).toHaveText([
      'Month',
      'Rent payments',
      'Maintenance charge',
      'Annual repairs',
    ])
    const row = table.getByRole('row').nth(1)
    await expect(row.getByRole('cell')).toHaveText([
      '€890.00',
      '€200.00',
      '€120.00',
    ])
  })

  test('A one-off month in the table', async ({ page }) => {
    await plusOwner(page)
    const id = await flatWithRent(page, { months: 1 })
    const last = monthAgo(1)
    await page.goto(`/properties/${id}/tenancy`)
    await setOneOffRent(page, {
      month: last.name,
      year: last.year,
      amount: '600',
    })
    await openStatistics(page)
    const table = await openTable(rentAndCharges(page))
    const now = monthAgo(0)
    const before = monthAgo(2)
    const current = table.getByRole('row').nth(1)
    await expect(current).toContainText(`From ${now.name} ${String(now.year)}`)
    await expect(current).toContainText('€890.00')
    await expect(current).not.toContainText('One-off month')
    const oneOff = table.getByRole('row').nth(2)
    await expect(oneOff).toContainText(`${last.name} ${String(last.year)}`)
    await expect(oneOff).toContainText('€600.00')
    await expect(oneOff).toContainText('One-off month')
    await expect(table.getByRole('row').nth(3)).toContainText(
      `${before.name} ${String(before.year)}`,
    )
  })
})

test.describe('The statistics figures in one table', () => {
  test('A phone has no table of all the figures', async ({ page }) => {
    await plusOwner(page)
    await flatWithRent(page, { months: 2 })
    await openStatistics(page)
    await expect(allFiguresTable(page)).toHaveCount(0)
    await expect(
      page.getByRole('heading', { name: 'Figures in one table' }),
    ).toHaveCount(0)
    await expect(
      netResult(page).getByRole('button', {
        name: 'Show the figures as a table',
      }),
    ).toBeVisible()
  })
})
