// The screenshots in the web app manifest, for the browser's install dialog
// (add-manifest-screenshots, decisions 2 and 3): the top of each screen, not
// the whole page, taken with the guide's demo data and saved to
// `public/screenshots/`. Run by `pnpm screenshots:generate`.
//
// The demo data pays the rent up to the month before, for the guide; here
// this month's rent is paid first, so the first pictures a new user sees
// don't lead with overdue rent. The year summary is Jussi's, the co-owner of
// Koivukatu only: Annika's would show Satamakatu's unrecorded rent.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu, LAST_YEAR, THIS_MONTH } from './demo.ts'
import { currentTenancyIdFi, demoFlatId } from './fi.ts'
import { ANNIKA, JUSSI, ROOT_DIR } from './paths.ts'

const DIR = join(ROOT_DIR, 'public/screenshots')

test.use({ storageState: ANNIKA })

/** Records Koivukatu's rent for this month, unless a rerun already did. */
test.beforeAll(async ({ browser }, testInfo) => {
  const page = await browser.newPage({
    storageState: ANNIKA,
    baseURL: testInfo.project.use.baseURL,
  })
  const id = await demoFlatId(page, koivukatu.streetAddress)
  const tenancy = await currentTenancyIdFi(page, id)
  await page.goto(`/properties/${id}/rent/${tenancy}/${THIS_MONTH}`)
  await waitForHydration(page)
  const paid = page.getByText(/^Maksettu /).first()
  if ((await paid.count()) === 0) {
    await page.getByRole('button', { name: 'Lisää maksu' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'Tallenna' }).click()
    await expect(dialog).toBeHidden()
  }
  await expect(paid).toBeVisible()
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
  test.use({ storageState: JUSSI })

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
