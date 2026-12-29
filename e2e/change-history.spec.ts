import { expect, test, type Page } from '@playwright/test'
import { deleteAccount } from './support/account-deletion'
import { addContact } from './support/building-info'
import { checkAccessibility } from './support/axe'
import {
  changeHistoryCard,
  latestChanges,
  openChangeHistory,
  openDetails,
} from './support/changes'
import { setPlusOf } from './support/plus'
import {
  currentTenancyId,
  markYearPaid,
  openRentMonth,
  openRentPayments,
  recordPayment,
} from './support/rent-payments'
import { openTenancy, setRentAccount } from './support/rent-invoices'
import { accepted, coOwned, ownerWithFlat } from './support/sharing'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'
import { addTenant, aino } from './support/tenancies'
import { entryDetails, logEntry } from './support/transactions'

// The tests' language is English, so the app is in English.

const lastYear = new Date().getFullYear() - 1
const repair = (amount = '145,50') => ({
  category: 'Annual repair',
  amount,
  date: `12/11/${String(lastYear)}`,
})
/**
 * Annika's flat, covered by her Plus from now on: she gets Plus after adding
 * it, so adding the flat is not one of its changes.
 */
async function coveredFlat(page: Page) {
  const id = await ownerWithFlat(page)
  await setPlusOf(page)
  return id
}

const DAY_TIME = /\d\d\/\d\d\/\d{4}, \d\d:\d\d/

test.describe("Recording a flat's changes", () => {
  test('A change on a covered flat is recorded', async ({ page }) => {
    const id = await coveredFlat(page)
    await logEntry(page, id, repair())

    await openDetails(page, id)

    await expect(latestChanges(page).getByRole('listitem')).toHaveCount(1)
    await expect(latestChanges(page)).toContainText('Entry added')
  })

  test("A change on a flat Plus doesn't cover is not recorded", async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await logEntry(page, id, repair())

    await setPlusOf(page)
    await openDetails(page, id)

    await expect(latestChanges(page)).toContainText('No changes yet')
    await expect(latestChanges(page).getByRole('listitem')).toHaveCount(0)
  })

  test('Changes before Plus are not shown later', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await logEntry(page, id, repair('100'))
    await setPlusOf(page)
    await logEntry(page, id, repair('200'))

    await openChangeHistory(page, id)

    await expect(page.getByRole('listitem')).toHaveCount(1)
    await expect(page.getByRole('listitem')).toContainText('€200.00')
  })
})

test.describe('The latest changes on the flat details page', () => {
  test('The five latest changes', async ({ page }) => {
    const id = await coveredFlat(page)
    for (const amount of ['1', '2', '3', '4', '5', '6']) {
      await logEntry(page, id, repair(amount))
    }

    await openDetails(page, id)

    const items = latestChanges(page).getByRole('listitem')
    await expect(items).toHaveCount(5)
    await expect(items.first()).toContainText('€6.00')
    await expect(items.last()).toContainText('€2.00')
    await expect(
      latestChanges(page).getByRole('link', { name: 'Show all' }),
    ).toBeVisible()
  })

  test('A member sees the changes', async ({ page, browser }) => {
    const { id, jussi } = await accepted(page, browser, { plus: true })
    await logEntry(page, id, repair())

    await openDetails(jussi, id)

    await expect(latestChanges(jussi)).toContainText('Entry added')
    await expect(latestChanges(jussi)).toContainText('Annika')
  })

  test('Own changes are shown as Sinä', async ({ page, browser }) => {
    const { id, jussi } = await accepted(page, browser, { plus: true })
    await logEntry(page, id, repair())

    const added = (viewer: Page) =>
      latestChanges(viewer)
        .getByRole('listitem')
        .filter({ hasText: 'Entry added' })

    await openDetails(page, id)
    await expect(added(page)).toContainText('You · ')

    await openDetails(jussi, id)
    await expect(added(jussi)).toContainText('Annika · ')
  })

  test('No changes yet', async ({ page }, testInfo) => {
    const id = await coveredFlat(page)

    await openDetails(page, id)

    await expect(latestChanges(page)).toContainText('No changes yet')
    await checkAccessibility(page, testInfo, 'details page, no changes')
  })
})

test.describe('How a change reads', () => {
  test('An added entry reads with its current details', async ({
    page,
  }, testInfo) => {
    const id = await coveredFlat(page)
    await logEntry(page, id, repair())
    await openDetails(page, id)

    const item = latestChanges(page).getByRole('listitem')
    await expect(item).toContainText('Entry added')
    await expect(item).toContainText('Annual repair')
    await expect(item).toContainText('€145.50')
    await expect(item).toContainText('You')
    await expect(item).toContainText(DAY_TIME)
    await checkAccessibility(page, testInfo, 'details page, changes')

    await item.getByRole('link').click()
    await expect(page.getByRole('heading', { name: 'Expense' })).toBeVisible()
    await expect(entryDetails(page).getByText('-€145.50')).toBeVisible()
  })

  test('A change of the building info opens nothing', async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser, { plus: true })
    await addContact(jussi, id, {
      kind: 'Maintenance company',
      name: 'Tampereen Talohuolto',
      phone: '03 123 4567',
    })
    await openDetails(page, id)

    const item = latestChanges(page).getByRole('listitem').first()
    await expect(item).toContainText('Building contact added')
    await expect(item).toContainText('Jussi')
    await expect(item).toContainText(DAY_TIME)
    await expect(item).not.toContainText('Tampereen Talohuolto')
    await expect(item.getByRole('link')).toHaveCount(0)
  })

  test("A year's rent marked as paid opens the year", async ({ page }) => {
    const id = await coveredFlat(page)
    await addTenant(page, id, {
      ...aino,
      contractMade: '01/12/2022',
      start: '01/01/2023',
    })
    await openRentPayments(page, id, 2023)
    await markYearPaid(page, 2023)
    await openDetails(page, id)

    const item = latestChanges(page).getByRole('listitem').first()
    await expect(item).toContainText('Rents marked as paid')
    await expect(item).toContainText('2023')
    await expect(item).not.toContainText('€')
    await expect(item).toContainText('You')

    await item.getByRole('link').click()
    await expect(page).toHaveURL(/\/rent\?year=2023$/)
    await expect(
      page.getByRole('button', { name: '2023', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  test('A deleted entry shows only its kind', async ({ page }) => {
    const id = await coveredFlat(page)
    await logEntry(page, id, repair())
    await page.getByRole('listitem').getByRole('link').click()
    await page.getByRole('link', { name: 'Edit' }).click()
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Delete entry' }).click()
    await page
      .getByRole('dialog', { name: 'Delete this entry?' })
      .getByRole('button', { name: 'Delete' })
      .click()
    await expect(
      page.getByRole('heading', { name: `No entries for ${String(lastYear)}` }),
    ).toBeVisible()

    await openDetails(page, id)

    const [deleted, added] = await latestChanges(page)
      .getByRole('listitem')
      .all()
    await expect(deleted).toContainText('Entry deleted')
    await expect(deleted).toContainText('You')
    await expect(added).toContainText('Entry added')
    await expect(added).not.toContainText('€145.50')
    await expect(added.getByRole('link')).toHaveCount(0)
  })

  test('A corrected entry shows its current amount', async ({ page }) => {
    const id = await coveredFlat(page)
    await logEntry(page, id, repair())
    await page.getByRole('listitem').getByRole('link').click()
    await page.getByRole('link', { name: 'Edit' }).click()
    await waitForHydration(page)
    await page.getByRole('textbox', { name: 'Amount' }).fill('154,50')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(entryDetails(page).getByText('-€154.50')).toBeVisible()

    await openDetails(page, id)

    const items = latestChanges(page).getByRole('listitem')
    await expect(items).toHaveCount(2)
    await expect(items.first()).toContainText('Entry edited')
    await expect(items.first()).toContainText('€154.50')
    await expect(items.last()).toContainText('Entry added')
    await expect(items.last()).toContainText('€154.50')
  })

  test("A deleted account's change", async ({ page, browser }) => {
    const { id, jussi, jussiEmail } = await coOwned(page, browser, {
      plus: true,
    })
    await addTenant(page, id, aino)
    const tenancy = await currentTenancyId(page, id)
    await openRentMonth(jussi, id, tenancy, '2026-01')
    await recordPayment(jussi, { amount: '500', paidOn: '04/01/2026' })
    await deleteAccount(jussi, jussiEmail)

    await openDetails(page, id)

    await expect(
      latestChanges(page)
        .getByRole('listitem')
        .filter({ hasText: 'Rent payment recorded' }),
    ).toContainText('Deleted user')
  })

  test('A rent payment opens its month', async ({ page }) => {
    const id = await coveredFlat(page)
    await addTenant(page, id, aino)
    const tenancy = await currentTenancyId(page, id)
    await openRentMonth(page, id, tenancy, '2026-01')
    await recordPayment(page, { amount: '500', paidOn: '04/01/2026' })

    await openDetails(page, id)

    const item = latestChanges(page)
      .getByRole('listitem')
      .filter({ hasText: 'Rent payment recorded' })
    await expect(item).toContainText('January 2026')
    await item.getByRole('link').click()
    await expect(page).toHaveURL(
      new RegExp(`/properties/${id}/rent/${tenancy}/2026-01$`),
    )
  })

  test('A set rent account reads with the tenant', async ({ page }) => {
    const id = await coveredFlat(page)
    await addTenant(page, id, aino)
    await openTenancy(page, id)
    await setRentAccount(page)

    await openDetails(page, id)

    const item = latestChanges(page)
      .getByRole('listitem')
      .filter({ hasText: "Payee's account saved" })
    await expect(item).toContainText('Aino')
    await expect(item).not.toContainText('Koski')
    await expect(item).toContainText('You')
    await item.getByRole('link').click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
  })

  test('A change of an ended tenancy opens its page', async ({ page }) => {
    const id = await coveredFlat(page)
    await addTenant(page, id, {
      ...aino,
      ending: { by: 'Tenant', noticeDate: '01/11/2025', lastDay: '31/12/2025' },
    })
    const href = await page
      .getByRole('region', { name: 'Other tenancies' })
      .getByRole('link', { name: /Aino Koski/ })
      .getAttribute('href')
    await page.goto(`${href ?? ''}/fees/new`)
    await waitForHydration(page)
    await page
      .getByRole('button', { name: 'Water charge', exact: true })
      .click()
    await page.getByRole('textbox', { name: /^Amount/ }).fill('22')
    await page.getByRole('textbox', { name: 'Valid from' }).fill('01/03/2025')
    await page.getByRole('button', { name: 'Add fee' }).click()
    await expect(page).toHaveURL(new RegExp(`${href ?? ''}$`))

    await openDetails(page, id)
    await latestChanges(page)
      .getByRole('listitem')
      .filter({ hasText: 'Fee on top of the rent added' })
      .getByRole('link')
      .click()
    await expect(page).toHaveURL(new RegExp(`${href ?? ''}$`))
    await expect(
      page.getByRole('heading', { name: 'Aino Koski' }),
    ).toBeVisible()
  })
})

test.describe('The change history page', () => {
  test('The whole history', async ({ page }, testInfo) => {
    const id = await coveredFlat(page)
    await logEntry(page, id, repair('1'))
    await logEntry(page, id, repair('2'))
    await openDetails(page, id)

    await latestChanges(page).getByRole('link', { name: 'Show all' }).click()

    await expect(
      page.getByRole('heading', { name: 'Change history', level: 1 }),
    ).toBeVisible()
    await expect(page.getByRole('listitem')).toHaveCount(2)
    await expect(page.getByRole('button', { name: 'Show more' })).toHaveCount(0)
    await checkAccessibility(page, testInfo, 'change history page')

    await page.getByRole('button', { name: 'Back to the flat' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}$`))
  })

  test('A user without access', async ({ page, browser }) => {
    const id = await coveredFlat(page)
    await logEntry(page, id, repair())
    const pekka = await browser.newPage()
    await signIn(pekka, uniqueEmail('pekka'), 'Pekka')

    await openChangeHistory(pekka, id)

    await expect(
      pekka.getByRole('heading', { name: 'Flat not found' }),
    ).toBeVisible()
    await expect(pekka.getByRole('listitem')).toHaveCount(0)
  })
})

test.describe("The change history on a flat Plus doesn't cover", () => {
  test("A flat Plus doesn't cover", async ({ page }, testInfo) => {
    const id = await ownerWithFlat(page)

    await openDetails(page, id)

    await expect(changeHistoryCard(page)).toContainText(
      'The change history comes with Kotivalo Plus when an owner of the flat has it.',
    )
    await expect(latestChanges(page)).toHaveCount(0)
    await checkAccessibility(page, testInfo, 'details page, Plus card')

    await openChangeHistory(page, id)
    await expect(
      page.getByRole('heading', { name: 'Flat not found' }),
    ).toBeVisible()
  })

  test('Plus ends', async ({ page }) => {
    const id = await coveredFlat(page)
    await logEntry(page, id, repair())
    await setPlusOf(page, false)

    await openDetails(page, id)
    await expect(changeHistoryCard(page)).toBeVisible()
    await expect(page.getByText('Entry added')).toHaveCount(0)

    await setPlusOf(page)
    await openDetails(page, id)
    await expect(latestChanges(page)).toContainText('Entry added')
  })
})
