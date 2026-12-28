// The screenshots in the web app manifest, for the browser's install dialog
// (add-manifest-screenshots, decisions 2 and 3): the top of each screen, not
// the whole page, taken with the guide's demo data and saved to
// `public/screenshots/`. Run by `pnpm screenshots:generate`.
//
// The demo data pays the rent up to the month before, for the guide; here
// this month's rent is paid first, so the first pictures a new user sees
// don't lead with overdue rent, and deleted again afterwards, because the
// guide's capture shares the local database and shows this month unpaid.
// The year summary is Oskari's, the co-owner of Koivukatu only: Annika's would
// show Satamakatu's unrecorded rent.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu, LAST_YEAR, THIS_MONTH } from './demo.ts'
import { currentTenancyId, demoFlatId, paidLine, ui, uiPrefix } from './ui.ts'
import { authFiles, ROOT_DIR } from './paths.ts'

// Finnish only: the install dialog's screenshots come from the Finnish demo.
const ANNIKA = authFiles('fi').annika
const OSKARI = authFiles('fi').oskari

const DIR = join(ROOT_DIR, 'public/screenshots')

// The payments page alone, without the year's table of the wide screen: its
// heading would pass for a recorded payment.
const PHONE = { width: 390, height: 844 }

test.use({ storageState: ANNIKA })

/** Koivukatu's payments page for this month, as Annika. */
async function openThisMonth(page: Page): Promise<void> {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  const tenancy = await currentTenancyId(page, id)
  await page.goto(`/properties/${id}/rent/${tenancy}/${THIS_MONTH}`)
  await waitForHydration(page)
}

/** Records Koivukatu's rent for this month, unless a rerun already did. */
test.beforeAll(async ({ browser }, testInfo) => {
  const page = await browser.newPage({
    storageState: ANNIKA,
    baseURL: testInfo.project.use.baseURL,
    viewport: PHONE,
  })
  await openThisMonth(page)
  const paid = page.getByText(paidLine()).filter({ visible: true }).first()
  if ((await paid.count()) === 0) {
    await page.getByRole('button', { name: ui('rent_payment_add') }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: ui('rent_payment_save') }).click()
    await expect(dialog).toBeHidden()
  }
  await expect(paid).toBeVisible()
  await page.close()
})

/**
 * Deletes this month's payments again, also after a failed run: the demo
 * data never pays this month, so each one is from a manifest run, and one
 * left over by an interrupted run goes here too.
 */
test.afterAll(async ({ browser }, testInfo) => {
  const page = await browser.newPage({
    storageState: ANNIKA,
    baseURL: testInfo.project.use.baseURL,
    viewport: PHONE,
  })
  await openThisMonth(page)
  const remove = page.getByRole('button', {
    name: uiPrefix('rent_month_delete_label', { amount: '@', date: '@' }),
  })
  while ((await remove.count()) > 0) {
    const left = await remove.count()
    await remove.first().click()
    const dialog = page.getByRole('dialog')
    await dialog
      .getByRole('button', { name: ui('rent_payment_delete') })
      .click()
    await expect(dialog).toBeHidden()
    await expect(remove).toHaveCount(left - 1)
  }
  await expect(
    page.getByText(paidLine()).filter({ visible: true }),
  ).toHaveCount(0)
  await page.close()
})

async function save(page: Page, file: string): Promise<void> {
  await waitForHydration(page)
  await page.waitForLoadState('networkidle')
  mkdirSync(DIR, { recursive: true })
  await page.screenshot({
    path: join(DIR, file),
    animations: 'disabled',
    caret: 'hide',
  })
}

test.describe('Phone', () => {
  test('The flats list', async ({ page }) => {
    await page.goto('/')
    await expect(
      page.getByRole('link', { name: new RegExp(koivukatu.streetAddress) }),
    ).toBeVisible()
    await save(page, 'flats-list.png')
  })

  test('A flat and its tenancy', async ({ page }) => {
    const id = await demoFlatId(page, koivukatu.streetAddress)
    await page.goto(`/properties/${id}`)
    await expect(page.getByText(koivukatu.streetAddress).first()).toBeVisible()
    await save(page, 'flat-details.png')

    await page.goto(`/properties/${id}/tenancy`)
    await expect(page.getByText('Aino Koski').first()).toBeVisible()
    await save(page, 'tenancy.png')
  })
})

test.describe('Phone, the co-owner', () => {
  test.use({ storageState: OSKARI })

  test('The year summary', async ({ page }) => {
    await page.goto(`/year-summary?year=${String(LAST_YEAR)}`)
    await expect(
      page.getByRole('heading', { level: 1, name: String(LAST_YEAR) }),
    ).toBeVisible()
    await save(page, 'year-summary.png')
  })
})

test.describe('Desktop', () => {
  test.use({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
  })

  test('The flats list', async ({ page }) => {
    await page.goto('/')
    await expect(
      page.getByRole('link', { name: new RegExp(koivukatu.streetAddress) }),
    ).toBeVisible()
    await save(page, 'desktop-flats-list.png')
  })
})
