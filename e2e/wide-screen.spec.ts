import { rentIncreaseCard, setIncreaseTerms } from './support/rent-increases'
import {
  expect,
  test,
  type Locator,
  type Page,
  type Response,
} from '@playwright/test'
import { attentionCard, completeFlat } from './support/attention'
import { checkAccessibility } from './support/axe'
import { addFlat, card, flatId, kuusikuja } from './support/flats'
import { setPlus } from './support/plus'
import {
  addFinancingCharge,
  openAmounts,
  setAmount,
  setOneOffCharge,
  setTreatment,
} from './support/amounts'
import {
  allFiguresTable,
  chooseFlat,
  flatWithRent,
  incomeAndCosts,
  monthAgo,
  monthColumn,
  netResult,
  openStatistics,
  rentAndCharges,
  showYears,
} from './support/statistics'
import {
  flatWithLedger,
  ledgerMonth,
  ledgerMonthsTable,
  ledgerYear,
  openLedger,
} from './support/ledger'
import {
  addChargeInvoice,
  addChargeNotice,
  addPaperWithSummary,
  chargeCard,
  chargeInvoiceFlat,
  expectCardRead,
} from './support/charge-invoices'
import { BACK, newsName, openWhatsNew, setNewsSeen } from './support/whats-new'
import { addUsageCharge, openUsageCharges } from './support/usage-charges'
import {
  addDocument,
  documentDetails,
  openDocuments,
  pdfFile,
} from './support/documents'
import {
  currentTenancyId,
  openRentMonth,
  openRentPayments,
  recordPayment,
  rentRow,
  rentTable,
} from './support/rent-payments'
import { accepted, coOwned, ownerWithFlat } from './support/sharing'
import { addTenant, aino } from './support/tenancies'
import {
  entriesTable,
  entryDetails,
  jpegPhoto,
  logEntry,
  pdfReceipt,
  twoExpenses,
} from './support/transactions'
import { todayInFinland } from './support/data-export'
import {
  holderButton,
  openYearSummary,
  summaryCard,
} from './support/year-summary'
import {
  enterCode,
  signIn,
  uniqueEmail,
  waitForHydration,
} from './support/sign-in'

// Wide screens run in the `desktop` project (1280 × 800); a describe sets
// another viewport for a tablet. The tests' language is English.

/** The page doesn't scroll sideways. */
async function noSideScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  )
  expect(overflow).toBeLessThanOrEqual(0)
}

/** A table's own box doesn't scroll sideways either. */
async function fits(table: Locator) {
  const overflow = await table.evaluate((e) => e.scrollWidth - e.clientWidth)
  expect(overflow).toBeLessThanOrEqual(0)
}

async function box(locator: Locator) {
  const result = await locator.boundingBox()
  if (result === null) {
    throw new Error('The element is not visible')
  }
  return result
}

/** The element is centred between `left` and `right`, within a pixel. */
function expectCentred(
  b: { x: number; width: number },
  left: number,
  right: number,
) {
  expect(Math.abs(b.x + b.width / 2 - (left + right) / 2)).toBeLessThanOrEqual(
    1,
  )
}

const sideNav = (page: Page) =>
  page.getByRole('navigation', { name: 'Main navigation' })

/** The space beside the side navigation, as `left` and `right`. */
async function space(page: Page) {
  const nav = await box(sideNav(page))
  return { left: nav.x + nav.width, right: page.viewportSize()?.width ?? 0 }
}

/** The side navigation is a column at the left edge, the full height. */
async function expectSideNav(page: Page) {
  const nav = await box(sideNav(page))
  expect(nav.x).toBe(0)
  expect(nav.height).toBe(page.viewportSize()?.height)
}

/** A group of the details page's actions panel. */
const panel = (page: Page, name: 'Flat pages' | 'Actions') =>
  page.getByRole('region', { name })

/** Archives the flat from the panel of actions and lands on the list. */
async function archiveFlatFromPanel(page: Page, id: string) {
  await page.goto(`/properties/${id}`)
  await waitForHydration(page)
  await panel(page, 'Actions')
    .getByRole('button', { name: 'Archive flat' })
    .click()
  await page
    .getByRole('dialog', { name: 'Archive the flat?' })
    .getByRole('button', { name: 'Archive' })
    .click()
  await expect(page).toHaveURL(/\/$/)
}

/** The menu of a flat's pages, from 1200 px. */
const flatMenu = (page: Page) =>
  page.getByRole('navigation', { name: 'Flat pages' })

const currentPage = (page: Page) =>
  flatMenu(page).getByRole('link').and(page.locator('[aria-current="page"]'))

const names = (locator: Locator) => locator.allTextContents()

const currentItem = (page: Page) =>
  sideNav(page).getByRole('link').and(page.locator('[aria-current="page"]'))

test.describe('The content column on wide screens', () => {
  test('A form in a laptop window', async ({ page }, testInfo) => {
    // With Plus, so the new flat page shows its form.
    await ownerWithFlat(page, { plus: true })
    await page.goto('/properties/new')
    await waitForHydration(page)

    const column = await box(page.locator('form'))
    const { left, right } = await space(page)
    expect(column.width).toBe(560)
    expectCentred(column, left, right)
    const save = await box(page.getByRole('button', { name: 'Save flat' }))
    expect(save.width).toBeLessThanOrEqual(560)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'new flat form, laptop')
  })

  test('The flat details page in a laptop window', async ({
    page,
  }, testInfo) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}`)
    await waitForHydration(page)

    const main = await box(page.getByRole('main'))
    const menu = await box(flatMenu(page))
    expect(main.x).toBeGreaterThanOrEqual(menu.x + menu.width)
    expect(main.width).toBeGreaterThan(720)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'flat details, laptop')
  })

  test('Sign-in in a laptop window', async ({ page }, testInfo) => {
    await page.goto('/sign-in')
    await waitForHydration(page)

    const form = await box(page.locator('form'))
    expect(form.width).toBeLessThanOrEqual(560)
    expectCentred(form, 0, 1280)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'sign-in, laptop')
  })

  test('A dialog in a laptop window', async ({ page }, testInfo) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}`)
    await waitForHydration(page)
    await panel(page, 'Actions')
      .getByRole('button', { name: 'Archive flat' })
      .click()

    const dialog = page.getByRole('dialog', { name: 'Archive the flat?' })
    await expect(dialog).toBeVisible()
    expect((await box(dialog)).width).toBeLessThanOrEqual(560)
    await checkAccessibility(page, testInfo, 'archive dialog, laptop')
  })

  // Not a scenario: a bottom sheet is a dialog too, at most the form width.
  test('The holder sheet in a laptop window', async ({ page, browser }) => {
    await coOwned(page, browser)
    await page.goto('/year-summary')
    await waitForHydration(page)
    await holderButton(page).click()

    const sheet = await box(page.getByRole('dialog'))
    expect(sheet.width).toBeLessThanOrEqual(560)
    expectCentred(sheet, 0, 1280)
    // A sheet has rounded top corners (radii.hero).
    await expect(page.getByRole('dialog')).toHaveCSS(
      'border-top-left-radius',
      '28px',
    )
  })

  test('The statistics page in a small laptop window', async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 1024, height: 768 })
    const email = uniqueEmail('tilasto')
    await signIn(page, email, 'Annika')
    await setPlus(page.request, email)
    await flatWithRent(page, { months: 2 })
    await openStatistics(page)
    const main = await box(page.getByRole('main'))
    const { left, right } = await space(page)
    expect(main.width).toBeLessThanOrEqual(720)
    expectCentred(main, left, right)
    const net = await box(netResult(page))
    const breakdown = await box(incomeAndCosts(page))
    expect(net.y + net.height).toBeLessThanOrEqual(breakdown.y)
    await expect(allFiguresTable(page)).toBeHidden()
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'statistics, small laptop')
  })

  test('A page that is not found in a laptop window', async ({ page }) => {
    await signIn(page, uniqueEmail('eiloydy'))
    await page.goto('/properties/00000000-0000-0000-0000-000000000000')
    await waitForHydration(page)

    const main = await box(page.getByRole('main'))
    const { left, right } = await space(page)
    expect(main.width).toBe(560)
    expectCentred(main, left, right)
    await noSideScroll(page)
  })

  // Not a scenario: the dialogs' column cap leaves the image viewer full screen.
  test('The image viewer fills a laptop window', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await logEntry(page, id, {
      category: 'Annual repair',
      amount: '145,50',
      date: '12/11/2025',
      receipt: await jpegPhoto(page, 800, 600),
    })
    await entriesTable(page).getByRole('link').click()
    await page
      .getByRole('button', { name: 'Open the receipt full screen' })
      .click()

    const viewer = await box(page.getByRole('dialog', { name: 'Receipt' }))
    expect(viewer.width).toBe(1280)
    expect(viewer.height).toBe(800)
  })
})

const FOUR_FLATS = [
  'Hallilantie 12 B 8',
  'Koivupolku 7 A 4',
  'Kuusikuja 3 B 12',
  'Rantatie 15 C 21',
]

/**
 * Signs in with the four flats, each with charges and its housing company
 * details so that nothing needs attention, and returns their cards' boxes, in
 * order.
 */
async function fourFlatCards(page: Page) {
  const email = uniqueEmail('ruudukko')
  await signIn(page, email)
  await setPlus(page.request, email)
  for (const streetAddress of FOUR_FLATS) {
    await completeFlat(page, streetAddress)
  }
  await waitForHydration(page)
  return Promise.all(FOUR_FLATS.map((address) => box(card(page, address))))
}

test.describe('The flats grid on wide screens', () => {
  test('Three columns on a laptop', async ({ page }, testInfo) => {
    const [a, b, c, d] = await fourFlatCards(page)

    expect(b.y).toBe(a.y)
    expect(c.y).toBe(a.y)
    expect(a.x).toBeLessThan(b.x)
    expect(b.x).toBeLessThan(c.x)
    expect(d.y).toBeGreaterThan(a.y)
    expect(d.x).toBe(a.x)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'flats list, laptop')
  })

  test.describe('on a tablet', () => {
    test.use({ viewport: { width: 820, height: 1180 } })

    test('Two columns on a tablet', async ({ page }) => {
      const [a, b, c] = await fourFlatCards(page)

      expect(b.y).toBe(a.y)
      expect(a.x).toBeLessThan(b.x)
      expect(c.y).toBeGreaterThan(a.y)
      expect(c.x).toBe(a.x)
      await noSideScroll(page)
    })

    test("The year summary's flats on a tablet", async ({ page }) => {
      await fourFlatCards(page)
      await openYearSummary(page, new Date().getFullYear())
      const [a, b, c, d] = await Promise.all(
        FOUR_FLATS.map((address) => box(summaryCard(page, address))),
      )

      expect(b.y).toBe(a.y)
      expect(c.y).toBeGreaterThan(a.y)
      expect(c.x).toBe(a.x)
      const estimate = await box(
        page.getByRole('region', { name: 'Rental income after costs' }),
      )
      expect(estimate.y).toBeGreaterThan(d.y + d.height)
      expect(estimate.x).toBe(a.x)
      expect(estimate.x + estimate.width).toBeCloseTo(b.x + b.width, 0)
    })
  })

  test('The cards of a row are equally tall', async ({ page }) => {
    await fourFlatCards(page)
    const id = await flatId(page, 'Koivupolku 7 A 4')
    // The flats are owned from today, so the tenancy starts today.
    const today = new Date()
    const start = [today.getDate(), today.getMonth() + 1]
      .map((n) => String(n).padStart(2, '0'))
      .concat(String(today.getFullYear()))
      .join('/')
    await addTenant(page, id, { ...aino, contractMade: start, start })
    await page.goto('/')
    await waitForHydration(page)
    // The month's rent beside the cards leaves room for two in a row.
    const row = FOUR_FLATS.slice(0, 2)
    const cards = await Promise.all(
      row.map((address) => box(card(page, address).getByRole('link'))),
    )
    const titles = await Promise.all(
      row.map((address) => box(card(page, address).getByText(address))),
    )

    expect(new Set(cards.map((b) => b.height)).size).toBe(1)
    expect(new Set(titles.map((b) => b.y)).size).toBe(1)
  })
})

test.describe('The side navigation on wide screens', () => {
  test('The side navigation on the flats list', async ({ page }, testInfo) => {
    await signIn(page, uniqueEmail('sivupalkki'))
    await waitForHydration(page)
    await expectSideNav(page)
    await expect(currentItem(page)).toHaveAccessibleName('Flats')

    await sideNav(page).getByRole('link', { name: 'Account' }).click()

    await expect(page).toHaveURL(/\/account$/)
    await expect(currentItem(page)).toHaveAccessibleName('Account')
    await checkAccessibility(page, testInfo, 'account page, laptop')
  })

  test('The side navigation opens the statistics', async ({ page }) => {
    await signIn(page, uniqueEmail('sivupalkki'))
    await waitForHydration(page)

    await sideNav(page).getByRole('link', { name: 'Statistics' }).click()

    await expect(page).toHaveURL(/\/statistics(\?|$)/)
    await expect(currentItem(page)).toHaveAccessibleName('Statistics')
  })

  test("The side navigation in the bottom bar's order", async ({ page }) => {
    await signIn(page, uniqueEmail('sivupalkki'))
    await waitForHydration(page)

    // After New entry, the sections in the bottom bar's order.
    const links = sideNav(page).getByRole('link')
    await expect(links).toHaveCount(5)
    await expect(links.nth(1)).toHaveAccessibleName('Flats')
    await expect(links.nth(2)).toHaveAccessibleName('Statistics')
    await expect(links.nth(3)).toHaveAccessibleName('Taxes')
    await expect(links.nth(4)).toHaveAccessibleName('Account')
  })

  test('The side navigation on a form', async ({ page }) => {
    await signIn(page, uniqueEmail('sivupalkki'))
    await page.goto('/properties/new')
    await waitForHydration(page)

    await expectSideNav(page)
    await expect(currentItem(page)).toHaveAccessibleName('Flats')
    await expect(page.getByRole('button', { name: 'Close' })).toBeVisible()
  })

  test('The side navigation opens a new entry', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}`)
    await waitForHydration(page)

    await sideNav(page).getByRole('link', { name: 'New entry' }).click()

    await expect(page).toHaveURL(/\/transactions\/new$/)
    await expect(currentItem(page)).toHaveAccessibleName('New entry')
  })

  test("A flat's form 7H page is under Taxes", async ({ page }, testInfo) => {
    const id = await ownerWithFlat(page)
    await page.goto('/year-summary')
    await waitForHydration(page)
    await expect(currentItem(page)).toHaveAccessibleName('Taxes')
    await checkAccessibility(page, testInfo, 'year summary, laptop')

    await page.goto(`/year-summary/${id}`)
    await waitForHydration(page)

    await expectSideNav(page)
    await expect(currentItem(page)).toHaveAccessibleName('Taxes')
    await expect(
      page.getByRole('link', { name: /^Year summary/ }),
    ).toBeVisible()
  })

  test.describe('on a tablet', () => {
    test.use({ viewport: { width: 820, height: 1180 } })

    test('A tablet window has no side navigation', async ({ page }) => {
      await signIn(page, uniqueEmail('tabletti'))
      await waitForHydration(page)

      // The one navigation left is the bottom bar along the bottom edge.
      await expect(sideNav(page)).toHaveCount(1)
      const bar = await box(sideNav(page))
      expect(bar.y + bar.height).toBe(1180)
      // As wide as the flats list's column (the whole 820 px window), with
      // the four items together within the form width in the middle.
      expect(bar.width).toBe(820)
      const flats = await box(
        sideNav(page).getByRole('link', { name: 'Flats' }),
      )
      const account = await box(
        sideNav(page).getByRole('link', { name: 'Account' }),
      )
      const items = {
        x: flats.x,
        width: account.x + account.width - flats.x,
      }
      expect(items.width).toBeLessThanOrEqual(560)
      expectCentred(items, 0, 820)
      await noSideScroll(page)
    })
  })

  test('The welcome page has no side navigation', async ({ page }) => {
    await enterCode(page, uniqueEmail('tervetuloa'))
    await expect(page).toHaveURL(/\/welcome/)
    await waitForHydration(page)

    await expect(sideNav(page)).toHaveCount(0)
  })
})

test.describe('What is new on wide screens', () => {
  test('What is new is under Account', async ({ page }) => {
    await signIn(page, uniqueEmail('wide-news'), 'Annika')
    await openWhatsNew(page)

    const nav = sideNav(page)
    await expect(nav.getByRole('link', { name: 'Account' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(page.getByRole('link', { name: BACK })).toBeVisible()
  })

  test('The dot in the side navigation', async ({ page }) => {
    const email = uniqueEmail('wide-dot')
    await signIn(page, email, 'Annika')
    await setNewsSeen(page.request, email)
    await page.goto('/')
    await waitForHydration(page)

    await expect(
      sideNav(page).getByRole('link', { name: newsName('Account', 'new') }),
    ).toBeVisible()
  })
})

test.describe('The bottom navigation bar', () => {
  test('A laptop window has no bottom bar', async ({ page }) => {
    await signIn(page, uniqueEmail('alapalkki'))
    await waitForHydration(page)

    // One navigation in the accessibility tree: the side one, at the left.
    await expect(sideNav(page)).toHaveCount(1)
    await expectSideNav(page)
  })
})

test.describe("The flat's actions beside its details on wide screens", () => {
  test.describe('in a window below the menu of the pages', () => {
    test.use({ viewport: { width: 1190, height: 800 } })

    test('An owner sees the actions beside the page', async ({
      page,
    }, testInfo) => {
      const id = await ownerWithFlat(page)
      await addTenant(page, id, aino)
      await page.goto(`/properties/${id}`)
      await waitForHydration(page)

      expect(
        await names(panel(page, 'Flat pages').getByRole('listitem')),
      ).toEqual([
        'Charges',
        'Rent payments',
        'Entries',
        'Documents',
        'Ownership and sharing',
      ])
      expect(await names(panel(page, 'Actions').getByRole('listitem'))).toEqual(
        [
          'Edit flat',
          'End tenancy',
          'Add tenant',
          'Archive flat',
          'Delete flat',
        ],
      )
      await expect(
        page.getByRole('button', { name: 'More actions' }),
      ).toHaveCount(0)
      // The panel is beside the page's main column, not below it.
      const main = await box(page.getByRole('main'))
      const side = await box(panel(page, 'Flat pages'))
      expect(side.x).toBeGreaterThanOrEqual(main.x + main.width)
      await noSideScroll(page)
      await checkAccessibility(
        page,
        testInfo,
        'flat details with panel, laptop',
      )
    })
  })

  test('The actions beside the page and the menu', async ({
    page,
  }, testInfo) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}`)
    await waitForHydration(page)

    const menu = await box(flatMenu(page))
    const main = await box(page.getByRole('main'))
    const actions = await box(panel(page, 'Actions'))
    expect(menu.x + menu.width).toBeLessThanOrEqual(main.x)
    expect(actions.x).toBe(menu.x)
    expect(actions.y).toBeGreaterThanOrEqual(menu.y + menu.height)
    await expect(currentPage(page)).toHaveText('Flat details')
    await expect(panel(page, 'Flat pages')).toHaveCount(0)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'flat details with menu, laptop')
  })

  test('Another page of the flat has no actions', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}`)
    await waitForHydration(page)
    const before = await box(flatMenu(page))
    await expect(panel(page, 'Actions')).toBeVisible()
    await flatMenu(page).getByRole('link', { name: 'Entries' }).click()

    await expect(page).toHaveURL(/\/transactions$/)
    await expect(panel(page, 'Actions')).toHaveCount(0)
    expect(await box(flatMenu(page))).toEqual(before)
  })

  test("A member's panel", async ({ page, browser }) => {
    const { id, jussi } = await accepted(page, browser)
    await jussi.setViewportSize({ width: 1280, height: 800 })
    await jussi.goto(`/properties/${id}`)
    await waitForHydration(jussi)

    expect(await names(panel(jussi, 'Actions').getByRole('listitem'))).toEqual([
      'Edit flat',
      'Archive flat',
    ])
  })

  test('Archiving from the panel', async ({ page }) => {
    await archiveFlatFromPanel(page, await ownerWithFlat(page))

    await expect(page.getByRole('status')).toHaveText(
      'Kuusikuja 3 B 12 archived',
    )
  })

  // Not scenarios: from 1200 px the actions are in a box of their own, which
  // scrolls in a low window.
  test.describe('in a low laptop window', () => {
    test.use({ viewport: { width: 1280, height: 650 } })

    const restore = (page: Page) =>
      panel(page, 'Actions').getByRole('button', {
        name: 'Restore to your list',
      })
    const band = (page: Page) =>
      page.getByRole('region', { name: /^Archived \d/ })

    test('a refused restore from the panel is in view', async ({ page }) => {
      await signIn(page, uniqueEmail('palautus-paneeli'), 'Annika')
      await addFlat(page, kuusikuja)
      const id = await flatId(page, kuusikuja.streetAddress)
      await archiveFlatFromPanel(page, id)
      await addFlat(page, { ...kuusikuja, streetAddress: 'Koivupolku 7 A 4' })
      await page.goto(`/properties/${id}`)
      await waitForHydration(page)

      await restore(page).click()

      const alert = page.getByRole('alert')
      await expect(alert).toContainText('The free version covers one flat')
      await expect(alert).toBeInViewport({ ratio: 0.9 })
      await expect(band(page)).toBeVisible()
    })

    test('restoring from the panel removes the band', async ({ page }) => {
      const id = await ownerWithFlat(page)
      await archiveFlatFromPanel(page, id)
      await page.goto(`/properties/${id}`)
      await waitForHydration(page)
      await expect(band(page)).toBeVisible()

      await restore(page).click()

      await expect(band(page)).toHaveCount(0)
      await expect(
        panel(page, 'Actions').getByRole('button', { name: 'Archive flat' }),
      ).toBeVisible()
      await expect(page.getByRole('alert')).toHaveCount(0)
    })
  })

  test.describe('on a tablet', () => {
    test.use({ viewport: { width: 820, height: 1180 } })

    test('A tablet window keeps the menu', async ({ page }) => {
      const id = await ownerWithFlat(page)
      await page.goto(`/properties/${id}`)
      await waitForHydration(page)

      await expect(
        page.getByRole('button', { name: 'More actions' }),
      ).toBeVisible()
      await expect(panel(page, 'Actions')).toHaveCount(0)
      await expect(panel(page, 'Flat pages')).toHaveCount(0)
      const main = await box(page.getByRole('main'))
      expect(main.width).toBe(720)
      expectCentred(main, 0, 820)
    })
  })

  test.describe('in a window too narrow for the panel beside the page', () => {
    test.use({ viewport: { width: 910, height: 800 } })

    // Not a scenario: the panel wraps below the page, in the page's column.
    test('The panel lines up with the page below it', async ({ page }) => {
      const id = await ownerWithFlat(page)
      await page.goto(`/properties/${id}`)
      await waitForHydration(page)

      const main = await box(page.getByRole('main'))
      const side = await box(panel(page, 'Flat pages'))
      const { left, right } = await space(page)
      expectCentred(main, left, right)
      expect(side.y).toBeGreaterThanOrEqual(main.y + main.height)
      // The groups keep the page's own 20 px margin, as the cards above do.
      expectCentred(side, left, right)
      expect(side.x).toBe(main.x + 20)
      await noSideScroll(page)
    })
  })
})

test.describe("A flat's pages in a menu on wide screens", () => {
  test("Moving between a flat's pages with the menu", async ({
    page,
  }, testInfo) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}/transactions`)
    await waitForHydration(page)

    await expect(currentPage(page)).toHaveText('Entries')
    await expect(
      page.getByRole('button', { name: 'Back to the flat' }),
    ).toHaveCount(0)
    const first = await box(flatMenu(page))
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'entries with menu, laptop')

    await flatMenu(page).getByRole('link', { name: 'Income and costs' }).click()
    await expect(page).toHaveURL(`/properties/${id}/ledger`)
    await expect(currentPage(page)).toHaveText('Income and costs')
    expect((await box(flatMenu(page))).x).toBe(first.x)

    await flatMenu(page).getByRole('link', { name: 'Documents' }).click()
    await expect(page).toHaveURL(`/properties/${id}/documents`)
    await expect(currentPage(page)).toHaveText('Documents')
    const last = await box(flatMenu(page))
    expect([last.x, last.y]).toEqual([first.x, first.y])
  })

  test("A form has no menu of the flat's pages", async ({ page }) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}/edit`)
    await waitForHydration(page)

    await expect(page.locator('form')).toBeVisible()
    await expect(flatMenu(page)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Close' })).toBeVisible()
  })

  test('A flat that is not found has no menu', async ({ page }) => {
    await ownerWithFlat(page)
    await page.goto('/properties/unknown/transactions')
    await waitForHydration(page)

    await expect(
      page.getByRole('heading', { name: 'Flat not found' }),
    ).toBeVisible()
    await expect(flatMenu(page)).toHaveCount(0)
  })

  test.describe('in a small laptop window', () => {
    test.use({ viewport: { width: 1024, height: 768 } })

    test("A small laptop window has no menu of the flat's pages", async ({
      page,
    }) => {
      const id = await ownerWithFlat(page)
      await page.goto(`/properties/${id}/transactions`)
      await waitForHydration(page)

      await expect(flatMenu(page)).toHaveCount(0)
      await expect(
        page.getByRole('button', { name: 'Back to the flat' }),
      ).toBeVisible()
    })
  })
})

test.describe('The income and costs page as a table on wide screens', () => {
  const year = new Date().getFullYear() - 1
  const january = `01/01/${String(year)}`
  const row = (page: Page, month: string) =>
    ledgerMonthsTable(page).getByRole('row', { name: new RegExp(`^${month}`) })
  const cells = (locator: Locator) =>
    locator.getByRole('cell').allTextContents()

  test('The months as a table', async ({ page }, testInfo) => {
    const { id } = await flatWithLedger(page)
    await addUsageCharge(page, id, {
      kind: 'Water charge',
      amount: '22',
      from: january,
    })
    await openLedger(page, id, year)

    const table = ledgerMonthsTable(page)
    expect(await names(table.getByRole('columnheader'))).toEqual([
      'Month',
      'Rent payments',
      'Maintenance charge',
      'Water charge',
      'Recorded expenses',
      'Costs',
      'Net result',
    ])
    expect(await cells(row(page, 'March'))).toEqual([
      '€890.00',
      '€214.00',
      '€22.00',
      '–',
      '€236.00',
      '€654.00',
    ])
    expect((await cells(row(page, 'May')))[3]).toBe('€240.00')
    expect((await cells(row(page, 'All months')))[4]).toBe('€3,072.00')

    // The totals in one row above the table, the chosen month on its right.
    const totals = await box(ledgerYear(page, year))
    const months = await box(table)
    const card = await box(ledgerMonth(page, 'December'))
    expect(totals.y + totals.height).toBeLessThanOrEqual(months.y)
    expect(card.x).toBeGreaterThanOrEqual(months.x + months.width)
    expect(Math.abs(card.y - months.y)).toBeLessThanOrEqual(1)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'income and costs, laptop')
  })

  test('Choosing a month in the table', async ({ page }) => {
    const { id } = await flatWithLedger(page)
    await openLedger(page, id, year)
    await row(page, 'March').getByRole('link').click()

    await expect(page).toHaveURL(new RegExp(`month=${String(year)}-03`))
    await expect(row(page, 'March').getByRole('link')).toHaveAttribute(
      'aria-current',
      'true',
    )
    await expect(ledgerMonth(page, 'March')).toContainText('Aino')
    await expect(ledgerMonth(page, 'December')).toHaveCount(0)

    // A click anywhere on the row chooses it too.
    await row(page, 'May').getByRole('cell').last().click()
    await expect(ledgerMonth(page, 'May')).toContainText('Insurance')
    await expect(ledgerMonth(page, 'March')).toHaveCount(0)
  })

  test('The newest month is chosen first', async ({ page }) => {
    const { id } = await flatWithLedger(page)
    await openLedger(page, id, year)

    await expect(ledgerMonth(page, 'December')).toBeVisible()
    await expect(ledgerMonth(page, 'March')).toHaveCount(0)
    await expect(row(page, 'December').getByRole('link')).toHaveAttribute(
      'aria-current',
      'true',
    )
    await noSideScroll(page)
  })

  test('What is not counted has a column of its own', async ({ page }) => {
    const { id } = await flatWithLedger(page)
    await openAmounts(page, id)
    await addFinancingCharge(page, 'Putkiremontti', '86', january)
    await setTreatment(page, 'Placed in reserve', january)
    await openLedger(page, id, year)

    await expect(
      ledgerMonthsTable(page).getByRole('columnheader', {
        name: 'Not counted',
      }),
    ).toBeVisible()
    const march = await cells(row(page, 'March'))
    expect(march.at(-1)).toBe('€86.00')
    expect(march.at(-3)).toBe('€214.00')
  })

  test('the months stay in view when the table scrolls sideways', async ({
    page,
  }) => {
    const { id } = await flatWithLedger(page)
    await openAmounts(page, id)
    await addFinancingCharge(page, 'Putkiremonttilaina', '1 086', january)
    await setTreatment(page, 'Recorded as revenue', january)
    for (const name of [
      'Julkisivuremonttilaina',
      'Hissiremonttilaina',
      'Parvekeremonttilaina',
    ]) {
      await addFinancingCharge(page, name, '1 086', january)
    }
    await openLedger(page, id, year)

    const table = ledgerMonthsTable(page)
    const left = (await box(table)).x
    // The chosen month's row, another month's and the sums.
    const rows = ['December', 'March', 'All months'].map((name) =>
      row(page, name),
    )
    const rentBefore = await Promise.all(
      rows.map(async (r) => (await box(r.getByRole('cell').first())).x),
    )
    const scrolled = await table.evaluate((region) => {
      region.scrollLeft = region.scrollWidth
      return region.scrollLeft
    })
    expect(scrolled).toBeGreaterThan(50)

    for (const [i, r] of rows.entries()) {
      const month = await box(r.getByRole('rowheader'))
      expect(Math.abs(month.x - left)).toBeLessThanOrEqual(2)
      const rent = await box(r.getByRole('cell').first())
      expect(Math.abs(rentBefore[i] - scrolled - rent.x)).toBeLessThanOrEqual(1)
    }
    await noSideScroll(page)
  })

  test('a year with only the tenths of improvements fills the page', async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await logEntry(page, id, {
      category: 'Improvement',
      amount: '8 400',
      date: `12/03/${String(year)}`,
    })
    await openLedger(page, id, year + 1)

    const tenths = page.locator('section').filter({
      has: page.getByRole('heading', {
        name: 'Straight-line depreciation of improvements',
      }),
    })
    await expect(ledgerMonthsTable(page)).toHaveCount(0)
    const totals = await box(ledgerYear(page, year + 1))
    const card = await box(tenths)
    expect(card.x).toBe(totals.x)
    expect(card.width).toBe(totals.width)
  })

  test('the chosen month is kept after its one-off form', async ({ page }) => {
    const { id } = await flatWithLedger(page)
    await addUsageCharge(page, id, {
      kind: 'Water charge',
      amount: '22',
      from: january,
    })
    await openLedger(page, id, year)
    await row(page, 'March').getByRole('link').click()

    for (const charge of [/Maintenance charge/, /Water charge/]) {
      await ledgerMonth(page, 'March')
        .getByRole('link', { name: charge })
        .click()
      await expect(page).toHaveURL(/\/one-off\?/)
      await page.getByRole('button', { name: 'Close' }).click()
      await expect(page).toHaveURL(
        `/properties/${id}/ledger?year=${String(year)}&month=${String(year)}-03`,
      )
      await expect(ledgerMonth(page, 'March')).toBeVisible()
    }
  })
})

/** Annika's flat with two expenses last year, its entries page open. */
async function openTwoExpenses(page: Page) {
  const id = await ownerWithFlat(page)
  const year = await twoExpenses(page, id)
  await page.goto(`/properties/${id}/transactions?year=${String(year)}`)
  await waitForHydration(page)
  return { id, year }
}
const entryRow = (page: Page, category: string) =>
  entriesTable(page).getByRole('row').filter({ hasText: category })

test.describe('The entries as a table on wide screens', () => {
  test('The entries in a table', async ({ page }, testInfo) => {
    const { year } = await openTwoExpenses(page)

    const rows = entriesTable(page).getByRole('row')
    await expect(rows).toHaveCount(4)
    await expect(rows.nth(1)).toContainText(`03/11/${String(year)}`)
    await expect(rows.nth(1).getByRole('cell')).toHaveText([
      'Annual repair',
      'Putkimies',
      'You',
      '',
      '-€145.50',
    ])
    await expect(
      rows.nth(1).getByRole('img', { name: 'Receipt attached' }),
    ).toBeVisible()
    await expect(rows.nth(2).getByRole('cell')).toHaveText([
      'Insurance',
      '',
      'You',
      '–',
      '-€98.00',
    ])
    await expect(rows.nth(3)).toContainText('-€243.50')
    // At the top beside the years, and no bar at the bottom.
    const add = page.locator('header').getByRole('link', { name: 'New entry' })
    await expect(add).toBeVisible()
    await expect(page.getByRole('contentinfo')).toHaveCount(0)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'entries, laptop')
  })

  test('Showing one category', async ({ page }) => {
    await openTwoExpenses(page)
    await page.getByRole('button', { name: 'Insurance (1)' }).click()

    await expect(page).toHaveURL(/category=insurance/)
    const rows = entriesTable(page).getByRole('row')
    await expect(rows).toHaveCount(3)
    await expect(rows.nth(1)).toContainText('Insurance')
    await expect(rows.nth(2)).toContainText('-€98.00')
    await expect(
      page.getByRole('region', { name: "Totals of the year's entries" }),
    ).toContainText('-€243.50')
  })
})

test.describe("An entry's details beside the entries on wide screens", () => {
  test('Going through the entries one by one', async ({ page }, testInfo) => {
    await openTwoExpenses(page)
    await entryRow(page, 'Annual repair').getByRole('link').click()

    const panel = entryDetails(page)
    await expect(panel).toContainText('-€145.50')
    await expect(page).toHaveURL(/\/transactions\/[^/?]+/)
    await expect(
      entryRow(page, 'Annual repair').getByRole('link'),
    ).toHaveAttribute('aria-current', 'true')
    const table = await box(entriesTable(page))
    expect((await box(panel)).x).toBeGreaterThanOrEqual(table.x + table.width)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'entry beside the entries')
    const repair = page.url()

    // A click anywhere on the row opens the entry too.
    await entryRow(page, 'Insurance').getByRole('cell').last().click()
    await expect(panel).toContainText('-€98.00')
    await expect(page).not.toHaveURL(repair)

    await page.goBack()
    await expect(page).toHaveURL(repair)
    await expect(panel).toContainText('-€145.50')
  })

  test('Closing the details', async ({ page }) => {
    const { id, year } = await openTwoExpenses(page)
    await entryRow(page, 'Insurance').getByRole('link').click()
    await entryDetails(page).getByRole('button', { name: 'Close' }).click()

    await expect(page).toHaveURL(
      new RegExp(`/properties/${id}/transactions\\?year=${String(year)}`),
    )
    await expect(entryDetails(page)).toHaveCount(0)
    await expect(entriesTable(page)).toBeVisible()
  })

  test('closing keeps the scroll position', async ({ page }) => {
    await openTwoExpenses(page)
    await entryRow(page, 'Insurance').getByRole('link').click()
    await expect(entryDetails(page)).toContainText('-€98.00')
    await page.setViewportSize({ width: 1280, height: 300 })
    await entryRow(page, 'Insurance').scrollIntoViewIfNeeded()
    await page.mouse.wheel(0, 60)
    const scrollY = () => page.evaluate(() => window.scrollY)
    await expect.poll(scrollY).toBeGreaterThan(0)

    await entryDetails(page).getByRole('button', { name: 'Close' }).click()

    await expect(entryDetails(page)).toHaveCount(0)
    expect(await scrollY()).toBeGreaterThan(0)
    await expect(entryRow(page, 'Insurance')).toBeInViewport()
  })

  test('Choosing a category the open entry is not in', async ({ page }) => {
    const { id, year } = await openTwoExpenses(page)
    await entryRow(page, 'Insurance').getByRole('link').click()
    await expect(entryDetails(page)).toContainText('-€98.00')

    // The entry's own category keeps it open.
    await page.getByRole('button', { name: 'Insurance (1)' }).click()
    await expect(page).toHaveURL(/\/transactions\/[^/?]+\?category=insurance$/)
    await expect(entryDetails(page)).toContainText('-€98.00')

    await page.getByRole('button', { name: 'Annual repair (1)' }).click()
    await expect(page).toHaveURL(
      `/properties/${id}/transactions?year=${String(year)}&category=annual_repair`,
    )
    await expect(entryDetails(page)).toHaveCount(0)
    await expect(entryRow(page, 'Annual repair')).toBeVisible()
  })

  test('the chosen category is kept after the edit form', async ({ page }) => {
    const { id, year } = await openTwoExpenses(page)
    await logEntry(page, id, {
      category: 'Insurance',
      amount: '50',
      date: `01/02/${String(year)}`,
    })
    await page.goto(
      `/properties/${id}/transactions?year=${String(year)}&category=insurance`,
    )
    await waitForHydration(page)
    await entryRow(page, '-€98.00').getByRole('link').click()

    const edit = entryDetails(page).getByRole('link', { name: 'Edit' })
    const details = /\/transactions\/[0-9a-f-]{36}\?category=insurance$/
    await edit.click()
    // The details beside the table have a close button too.
    await expect(page).toHaveURL(/\/edit\?category=insurance$/)
    // The address changes before the page does.
    await expect(
      page.getByRole('button', { name: 'Save changes' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page).toHaveURL(details)

    await edit.click()
    await expect(page).toHaveURL(/\/edit\?category=insurance$/)
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page).toHaveURL(details)

    // Moved to another category, the entry stays open beside all of them.
    await edit.click()
    await page
      .getByRole('button', { name: 'Annual repair', exact: true })
      .click()
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page).toHaveURL(/\/transactions\/[0-9a-f-]{36}$/)
    await expect(entryRow(page, '-€98.00').getByRole('link')).toHaveAttribute(
      'aria-current',
      'true',
    )

    await page.getByRole('button', { name: /^Insurance \(1\)/ }).click()
    // The rows' links keep the category once the table shows it.
    await expect(entryRow(page, '-€98.00')).toHaveCount(0)
    await entryRow(page, '-€50.00').getByRole('link').click()
    await edit.click()
    await expect(page).toHaveURL(/\/edit\?category=insurance$/)
    await page.getByRole('button', { name: 'Delete entry' }).click()
    await page
      .getByRole('dialog')
      .getByRole('button', { name: 'Delete' })
      .click()
    await expect(page).toHaveURL(
      `/properties/${id}/transactions?year=${String(year)}&category=insurance`,
    )
  })
})

/** Annika's flat with minutes and a financial statement, both PDFs, its documents open. */
async function openTwoPapers(page: Page) {
  const flat = await ownerWithFlat(page)
  const paper = (name: string, category: string, date: string) =>
    addDocument(page, flat, {
      file: pdfFile(`${category}.pdf`),
      kind: 'Housing company paper',
      category,
      name,
      date,
    })
  const minutes = await paper('Yhtiökokous 2026', 'Minutes', '15/05/2026')
  const statement = await paper(
    'Tilinpäätös 2025',
    'Financial statement',
    '28/04/2026',
  )
  await openDocuments(page, flat)
  return { flat, minutes, statement }
}

/** The frame got the file itself, not an error page. */
async function expectPdf(response: Response) {
  expect(response.status()).toBe(200)
  expect(await response.headerValue('content-type')).toBe('application/pdf')
}

const documentLink = (page: Page, name: string) =>
  page.getByRole('listitem').getByRole('link', { name: new RegExp(name) })

test.describe('A document beside the documents on wide screens', () => {
  test('Going through the documents one by one', async ({ page }, testInfo) => {
    const { minutes, statement } = await openTwoPapers(page)
    await expect(
      page.locator('header').getByRole('link', { name: 'Add document' }),
    ).toBeVisible()
    await expect(page.getByRole('contentinfo')).toHaveCount(0)
    await documentLink(page, 'Yhtiökokous 2026').click()

    const first = documentDetails(page, 'Yhtiökokous 2026')
    await expect(first).toContainText('15/05/2026')
    await expect(page).toHaveURL(new RegExp(`/documents/${minutes}$`))
    await expect(documentLink(page, 'Yhtiökokous 2026')).toHaveAttribute(
      'aria-current',
      'true',
    )
    const row = await box(documentLink(page, 'Yhtiökokous 2026'))
    expect((await box(first)).x).toBeGreaterThanOrEqual(row.x + row.width)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'document beside the documents')

    await documentLink(page, 'Tilinpäätös 2025').click()
    await expect(documentDetails(page, 'Tilinpäätös 2025')).toBeVisible()
    await expect(first).toHaveCount(0)
    await expect(page).toHaveURL(new RegExp(`/documents/${statement}$`))
  })

  test('The chosen group stays when a document opens', async ({ page }) => {
    await openTwoPapers(page)
    await page.getByRole('button', { name: 'Minutes', exact: true }).click()
    await expect(page).toHaveURL(/group=minutes/)
    await expect(documentLink(page, 'Tilinpäätös 2025')).toHaveCount(0)
    await documentLink(page, 'Yhtiökokous 2026').click()

    const details = documentDetails(page, 'Yhtiökokous 2026')
    await expect(details).toBeVisible()
    await expect(documentLink(page, 'Tilinpäätös 2025')).toHaveCount(0)
    await details.getByRole('button', { name: 'Close' }).click()

    await expect(details).toHaveCount(0)
    await expect(documentLink(page, 'Yhtiökokous 2026')).toBeVisible()
    await expect(documentLink(page, 'Tilinpäätös 2025')).toHaveCount(0)
  })

  test('Choosing a group the open document is not in', async ({ page }) => {
    const { flat } = await openTwoPapers(page)
    await documentLink(page, 'Yhtiökokous 2026').click()
    const details = documentDetails(page, 'Yhtiökokous 2026')
    await expect(details).toBeVisible()

    // The document's own group keeps it open.
    await page.getByRole('button', { name: 'Minutes', exact: true }).click()
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}\?group=minutes$/)
    await expect(details).toBeVisible()

    await page
      .getByRole('button', { name: 'Financial statements', exact: true })
      .click()
    await expect(page).toHaveURL(
      `/properties/${flat}/documents?group=financial_statement`,
    )
    await expect(details).toHaveCount(0)
    await expect(documentLink(page, 'Tilinpäätös 2025')).toBeVisible()
  })

  test('the chosen group is kept after the edit form', async ({ page }) => {
    await openTwoPapers(page)
    await page.getByRole('button', { name: 'Minutes', exact: true }).click()
    await expect(page).toHaveURL(/group=minutes/)
    // The rows' links keep the group once the list shows it.
    await expect(documentLink(page, 'Tilinpäätös 2025')).toHaveCount(0)
    await documentLink(page, 'Yhtiökokous 2026').click()

    const edit = documentDetails(page).getByRole('link', { name: 'Edit' })
    const details = /\/documents\/[0-9a-f-]{36}\?group=minutes$/
    await edit.click()
    await expect(page).toHaveURL(/\/edit\?group=minutes$/)
    // The details beside the list have a close button too: wait for the form.
    await expect(
      page.getByRole('button', { name: 'Save document' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page).toHaveURL(details)

    await edit.click()
    await expect(page).toHaveURL(/\/edit\?group=minutes$/)
    await page.getByRole('button', { name: 'Save document' }).click()
    await expect(page).toHaveURL(details)
    await expect(documentLink(page, 'Yhtiökokous 2026')).toBeVisible()
    await expect(documentLink(page, 'Tilinpäätös 2025')).toHaveCount(0)

    // Moved to another group, the document stays open beside all of them.
    await edit.click()
    await expect(page).toHaveURL(/\/edit\?group=minutes$/)
    await page.getByRole('button', { name: 'Notice', exact: true }).click()
    await page.getByRole('button', { name: 'Save document' }).click()
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)
    await expect(documentLink(page, 'Yhtiökokous 2026')).toHaveAttribute(
      'aria-current',
      'true',
    )
    await expect(documentLink(page, 'Tilinpäätös 2025')).toBeVisible()
  })

  test('the chosen group is kept after correcting a reading', async ({
    page,
  }) => {
    const flat = await chargeInvoiceFlat(page)
    const invoice = await addChargeInvoice(page, flat)
    await expectCardRead(page)
    const details = `/properties/${flat}/documents/${invoice}?group=charges`
    await page.goto(details)
    await waitForHydration(page)
    await chargeCard(page)
      .getByRole('button', { name: 'Correct', exact: true })
      .click()
    await expect(page).toHaveURL(/\/charges\?group=charges$/)
    await expect(
      page.getByRole('heading', { name: 'Correct the charges' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page).toHaveURL(details)

    const minutes = await addPaperWithSummary(page, flat, 'minutes')
    const paper = `/properties/${flat}/documents/${minutes}?group=minutes`
    await page.goto(paper)
    await waitForHydration(page)
    await chargeCard(page)
      .getByRole('button', { name: 'Correct the summary' })
      .click()
    await expect(page).toHaveURL(/\/summary\?group=minutes$/)
    await page.getByRole('button', { name: 'Save the summary' }).click()
    await expect(page).toHaveURL(paper)
  })

  test('the chosen group is kept after the treatment form', async ({
    page,
  }) => {
    const flat = await chargeInvoiceFlat(page)
    const notice = await addChargeNotice(
      page,
      flat,
      'charge_notice_capitalised',
    )
    const details = `/properties/${flat}/documents/${notice}?group=charges`
    const open = async () => {
      await page
        .getByRole('link', { name: /^(Set|Change) the treatment$/ })
        .click()
      await expect(page).toHaveURL(/\/amounts\/treatment\?.*group=charges/)
    }
    await page.goto(details)
    await waitForHydration(page)

    await open()
    await expect(
      page.getByRole('button', { name: 'Save treatment' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(page).toHaveURL(details)

    await open()
    await page.getByRole('button', { name: 'Save treatment' }).click()
    await expect(page).toHaveURL(details)
  })

  test('selecting a lower row keeps the scroll position', async ({ page }) => {
    await openTwoPapers(page)
    await documentLink(page, 'Yhtiökokous 2026').click()
    await expect(documentDetails(page, 'Yhtiökokous 2026')).toBeVisible()
    await page.setViewportSize({ width: 1280, height: 300 })
    await documentLink(page, 'Tilinpäätös 2025').scrollIntoViewIfNeeded()
    const scrollY = () => page.evaluate(() => window.scrollY)
    const before = await scrollY()
    expect(before).toBeGreaterThan(0)

    await documentLink(page, 'Tilinpäätös 2025').click()
    await expect(documentDetails(page, 'Tilinpäätös 2025')).toBeVisible()
    await expect(page.getByTitle('PDF file Tilinpäätös 2025')).toBeAttached()
    expect(await scrollY()).toBe(before)
  })

  test('closing keeps the scroll position', async ({ page }) => {
    await openTwoPapers(page)
    await documentLink(page, 'Tilinpäätös 2025').click()
    const details = documentDetails(page, 'Tilinpäätös 2025')
    await expect(details).toBeVisible()
    await page.setViewportSize({ width: 1280, height: 300 })
    await documentLink(page, 'Tilinpäätös 2025').scrollIntoViewIfNeeded()
    const scrollY = () => page.evaluate(() => window.scrollY)
    expect(await scrollY()).toBeGreaterThan(0)

    await details.getByRole('button', { name: 'Close' }).click()

    await expect(details).toHaveCount(0)
    expect(await scrollY()).toBeGreaterThan(0)
    await expect(documentLink(page, 'Tilinpäätös 2025')).toBeInViewport()
  })

  test('the list keeps its width on a large screen', async ({ page }) => {
    await openTwoPapers(page)
    await documentLink(page, 'Yhtiökokous 2026').click()
    await expect(documentDetails(page, 'Yhtiökokous 2026')).toBeVisible()
    const row = documentLink(page, 'Yhtiökokous 2026')
    const { width } = await box(row)

    await page.setViewportSize({ width: 1600, height: 900 })
    expect((await box(row)).width).toBe(width)
  })
})

test.describe("A document's file on the page on wide screens", () => {
  test('A PDF document on the page', async ({ page }) => {
    const { minutes } = await openTwoPapers(page)
    const file = page.waitForResponse(`**/api/documents/${minutes}`)
    await documentLink(page, 'Yhtiökokous 2026').click()

    const frame = page.getByTitle('PDF file Yhtiökokous 2026')
    await expect(frame).toBeVisible()
    await expectPdf(await file)
    const open = page.getByRole('link', { name: 'Open PDF' })
    await expect(open).toHaveAttribute('target', '_blank')
    await expect(open).toHaveAttribute('href', `/api/documents/${minutes}`)
  })
})

test.describe('A PDF receipt on the page on wide screens', () => {
  test('A PDF receipt beside the entries', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await logEntry(page, id, {
      category: 'Insurance',
      amount: '98',
      date: `18/06/${String(new Date().getFullYear() - 1)}`,
      receipt: pdfReceipt(),
    })
    const file = page.waitForResponse('**/api/receipts/**')
    await entriesTable(page).getByRole('link').click()

    const details = entryDetails(page)
    await expect(details.getByTitle('PDF file kuitti.pdf')).toBeVisible()
    await expectPdf(await file)
    await expect(
      details.getByRole('link', { name: 'Open the PDF receipt' }),
    ).toBeVisible()
  })
})

test.describe('The receipt beside the entry form on wide screens', () => {
  test('Checking an entry against its receipt', async ({ page }, testInfo) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/transactions/new?propertyId=${id}`)
    await waitForHydration(page)
    const amount = page.getByRole('textbox', { name: 'Amount' })
    await amount.fill('189,00')
    await page
      .getByLabel('Take a photo or choose a file')
      .setInputFiles(await jpegPhoto(page, 600, 900))

    const picture = page.getByRole('img', { name: /^Receipt / })
    await expect(picture).toBeVisible()
    await expect(amount).toHaveValue('189,00')
    const [left, right] = [await box(picture), await box(amount)]
    expect(left.x + left.width).toBeLessThanOrEqual(right.x)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'entry form beside its receipt')
    await page
      .getByRole('button', { name: 'Open the receipt full screen' })
      .click()
    await expect(page.getByRole('dialog', { name: 'Receipt' })).toBeVisible()
  })

  test('Removing the receipt from the form', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/transactions/new?propertyId=${id}`)
    await waitForHydration(page)
    await page
      .getByLabel('Take a photo or choose a file')
      .setInputFiles(await jpegPhoto(page, 600, 900))
    const picture = page.getByRole('img', { name: /^Receipt / })
    await expect(picture).toBeVisible()
    const amount = page.getByRole('textbox', { name: 'Amount' })
    await amount.fill('189,00')

    await page.getByRole('button', { name: 'Remove the receipt' }).click()

    await expect(picture).toHaveCount(0)
    await expect(amount).toHaveValue('189,00')
    // The save button fills the one column again, wider than the field's text.
    const save = await box(page.getByRole('button', { name: 'Save expense' }))
    expect(save.width).toBeGreaterThan((await box(amount)).width)
  })
})

test.describe('A read paper beside its file on wide screens', () => {
  test('Checking a charge invoice against its file', async ({
    page,
  }, testInfo) => {
    const id = await chargeInvoiceFlat(page)
    await addChargeInvoice(page, id)
    await expectCardRead(page)

    const file = await box(page.getByTitle(/^PDF file/))
    const card = await box(chargeCard(page))
    expect(file.x + file.width).toBeLessThanOrEqual(card.x)
    await expect(
      page.getByRole('heading', { name: 'Documents', exact: true }),
    ).toHaveCount(0)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'read paper beside its file')
  })

  test('Closing a read paper', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addChargeInvoice(page, id)
    await expectCardRead(page)
    await documentDetails(page).getByRole('button', { name: 'Close' }).click()

    await expect(
      page.getByRole('heading', { name: 'Documents', exact: true }),
    ).toBeVisible()
    await expect(page.locator('main').getByRole('listitem')).toHaveCount(1)
  })
})

test.describe("The invoice's charges compared on wide screens", () => {
  test('the whole table fits its card at 1200 px in Swedish', async ({
    page,
  }) => {
    // As long as the name of a financing charge without one.
    const id = await chargeInvoiceFlat(page, {
      financing: 'Finansieringsvederlag',
    })
    await addChargeInvoice(page, id)
    await expectCardRead(page)
    const address = page.url()
    await page.goto('/account')
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Svenska' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
    await page.setViewportSize({ width: 1200, height: 800 })
    await page.goto(address)

    const table = page.getByRole('table')
    await expect(table).toContainText('I Kotivalo')
    const clipped = await table.evaluate(({ parentElement }) =>
      parentElement
        ? parentElement.scrollWidth - parentElement.clientWidth
        : undefined,
    )
    expect(clipped).toBe(0)
  })

  test('Accepting changes nothing else than without the table', async ({
    page,
  }) => {
    const id = await chargeInvoiceFlat(page)
    await addChargeInvoice(page, id)
    await expectCardRead(page)

    const rows = chargeCard(page).getByRole('table').getByRole('row')
    await expect(rows).toHaveText([
      'ChargeIn KotivaloOn the invoiceChange',
      'Maintenance charge€214.00€228.00+€14.00',
      'Putkiremontti€86.00€93.10+€7.10',
      'Water charge€40.00€44.00+€4.00',
      /^Tietoliikenne.*–€6\.90–$/,
      'Total€340.00€372.00+€32.00',
    ])
    await chargeCard(page)
      .getByRole('button', { name: 'Accept the changes' })
      .click()

    await expect(
      chargeCard(page).getByText('The changes were saved.'),
    ).toBeVisible()
    await expect(rows.last()).toHaveText('Total€372.00€372.00No change')
    await expect(rows.nth(1)).toContainText('No change')
  })
})

/** Whether two cards are side by side with their tops on one line. */
async function sideBySide(left: Locator, right: Locator) {
  const [a, b] = [await box(left), await box(right)]
  expect(a.x + a.width).toBeLessThanOrEqual(b.x)
  expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(1)
}
const tenantCard = (page: Page) => page.getByRole('region', { name: aino.name })
const rentCard = (page: Page) =>
  page.getByRole('region', { name: 'Rent', exact: true })

test.describe("A tenancy's cards in two columns on wide screens", () => {
  test('The tenancy page in a laptop window', async ({ page }, testInfo) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    // Without the pointer to the charges, which comes in after hydration.
    await page.goto(`/properties/${id}/tenancy`)

    await sideBySide(tenantCard(page), rentCard(page))
    const top = page.locator('header')
    await expect(
      top.getByRole('link', { name: 'Edit the tenancy' }),
    ).toBeVisible()
    await expect(top.getByRole('link', { name: 'End tenancy' })).toBeVisible()
    await expect(
      tenantCard(page).getByRole('link', { name: /tenancy$/ }),
    ).toHaveCount(0)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'tenancy page in two columns')
  })

  test('A member sees the two columns without actions', async ({
    page,
    browser,
  }) => {
    const { id, jussi } = await accepted(page, browser)
    await addTenant(page, id, aino)
    await jussi.setViewportSize({ width: 1280, height: 800 })
    await jussi.goto(`/properties/${id}/tenancy`)

    await sideBySide(tenantCard(jussi), rentCard(jussi))
    await expect(
      jussi.getByRole('link', { name: /^(Edit the|End) tenancy$/ }),
    ).toHaveCount(0)
  })

  test('The page of an ended tenancy in a laptop window', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, {
      ...aino,
      start: '01/03/2025',
      termEnd: '31/12/2025',
    })
    await page.goto(`/properties/${id}/tenancy`)
    await page.getByRole('link', { name: new RegExp(aino.name) }).click()
    await expect(page).toHaveURL(/\/tenancy\/[0-9a-f-]{36}$/)

    await sideBySide(tenantCard(page), rentCard(page))
    await expect(
      page.locator('header').getByRole('link', { name: 'Edit the tenancy' }),
    ).toBeVisible()
    await expect(
      tenantCard(page).getByRole('link', { name: 'Edit the tenancy' }),
    ).toHaveCount(0)
  })

  test('Notice given in a 1200 px window', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await page.goto(`/properties/${id}/tenancy`)
    await page.getByRole('link', { name: 'End tenancy' }).click()
    await waitForHydration(page)
    await page.getByRole('button', { name: 'End tenancy' }).click()
    await expect(page).toHaveURL(new RegExp(`/properties/${id}/tenancy$`))
    await page.goto('/account')
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Svenska' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
    await page.setViewportSize({ width: 1200, height: 800 })
    await page.goto(`/properties/${id}/tenancy`)

    const title = page.getByRole('heading', { level: 1 })
    const actions = page.locator('header').getByRole('link')
    await expect(actions).toHaveCount(3)
    await expect(page.locator('header').getByRole('button')).toHaveCount(1)
    // The text itself: the heading's own box may be narrower.
    const right = await title.evaluate((element) => {
      const range = document.createRange()
      range.selectNodeContents(element)
      return range.getBoundingClientRect().right
    })
    for (const action of [
      ...(await actions.all()),
      page.locator('header').getByRole('button'),
    ]) {
      expect((await box(action)).x).toBeGreaterThanOrEqual(right)
    }
    await noSideScroll(page)
  })

  test('The rent increase card under the rent card on a laptop', async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await setIncreaseTerms(page, { method: 'Percentage', percentage: '3' })
    await page.goto(`/properties/${id}/tenancy`)

    const rent = await box(rentCard(page))
    const increase = await box(rentIncreaseCard(page))
    expect(Math.abs(increase.x - rent.x)).toBeLessThanOrEqual(1)
    const gap = increase.y - (rent.y + rent.height)
    expect(gap).toBeGreaterThanOrEqual(0)
    expect(gap).toBeLessThanOrEqual(24)
  })

  test('A vacant flat in a laptop window', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}/tenancy`)

    const prompt = await box(page.getByRole('region', { name: /vacant/i }))
    expect(prompt.width).toBeLessThanOrEqual(720)
  })
})

/** The year summary's table of flats and form 7H's rows. */
const taxTable = (page: Page) =>
  page.getByRole('region', { name: 'Flats in one table' })

test.describe('The year summary as a table on wide screens', () => {
  test('The flats in a table beside the result', async ({ page }, testInfo) => {
    await fourFlatCards(page)
    await openYearSummary(page, new Date().getFullYear())
    const table = taxTable(page)
    await expect(table.getByRole('rowheader')).toHaveText([
      ...FOUR_FLATS.map((address) => new RegExp(address)),
      'Total',
    ])
    const [flats, result, pdf, help] = await Promise.all([
      box(table),
      box(page.getByRole('region', { name: 'Rental income after costs' })),
      box(page.getByRole('button', { name: 'Download PDF' })),
      box(page.getByRole('link', { name: /^Ask about taxes/ })),
    ])

    expect(result.y).toBeGreaterThan(pdf.y)
    expect(result.y).toBeLessThanOrEqual(flats.y)
    expect(result.x).toBeGreaterThan(flats.x + flats.width)
    expect(pdf.x).toBe(result.x)
    expect(pdf.y).toBeLessThan(flats.y)
    expect(help.y).toBeLessThan(flats.y)
    await fits(table)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'year summary table, laptop')
  })

  test('the whole table fits in Finnish', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openAmounts(page, id)
    await setAmount(page, 'Maintenance charge', '2000', '01/01/2025')
    await page.goto('/account')
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Suomi' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'fi')
    await openYearSummary(page, 2025)
    const table = page.getByRole('region', { name: 'Asunnot taulukkona' })
    await expect(table).toContainText('24\u00a0000,00')
    await fits(table)
    await page.setViewportSize({ width: 1200, height: 800 })
    await fits(table)
  })

  test('The rows and the result of a flat', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openAmounts(page, id)
    await setAmount(page, 'Maintenance charge', '200', '01/01/2025')
    await openYearSummary(page, 2025)
    const row = taxTable(page).getByRole('row', { name: /Kuusikuja/ })
    await expect(row.getByRole('cell')).toHaveText([
      '€0.00',
      '€2,400.00',
      '€0.00',
      '€0.00',
      '€0.00',
      '-€2,400.00',
    ])
  })

  test('Opening a flat from its row', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openYearSummary(page, 2025)
    await taxTable(page).getByRole('cell').first().click()
    await expect(page).toHaveURL(`/year-summary/${id}?year=2025`)
  })

  test.describe('on a small laptop', () => {
    test.use({ viewport: { width: 1100, height: 800 } })

    test('A narrower window has the cards', async ({ page }) => {
      await ownerWithFlat(page)
      await openYearSummary(page, 2025)
      await expect(summaryCard(page, kuusikuja.streetAddress)).toBeVisible()
      await expect(taxTable(page)).toBeHidden()
      await noSideScroll(page)
    })
  })
})

test.describe('The form 7H page on wide screens', () => {
  const details = (page: Page) =>
    page.getByRole('region', { name: 'Flat details' })
  const rows = (page: Page) =>
    page.getByRole('region', { name: 'Rental income and costs' })

  test('The flats, the rows and the details side by side on a laptop', async ({
    page,
  }, testInfo) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/year-summary/${id}?year=2025`)
    await waitForHydration(page)
    const list = page.getByRole('navigation', { name: 'Flats' })
    const [a, b, c] = await Promise.all([
      box(list),
      box(details(page)),
      box(rows(page)),
    ])

    expect(a.x + a.width).toBeLessThanOrEqual(b.x)
    expect(a.x + a.width).toBeLessThanOrEqual(c.x)
    expect(c.x + c.width).toBeLessThan(b.x)
    expect(c.width).toBeGreaterThan(b.width)
    await expect(
      page.getByRole('link', { name: 'Back to the year summary' }),
    ).toBeHidden()
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'form 7H page, laptop')
    await list.getByRole('link', { name: 'Year summary 2025' }).click()
    await expect(page).toHaveURL('/year-summary?year=2025')
  })

  test('Going to another flat of the summary', async ({ page }) => {
    await fourFlatCards(page)
    const id = await flatId(page, 'Koivupolku 7 A 4')
    const year = String(new Date().getFullYear())
    await page.goto(`/year-summary/${id}?year=${year}`)
    await waitForHydration(page)
    const list = page.getByRole('navigation', { name: 'Flats' })
    await expect(
      list.getByRole('link', { name: /Koivupolku/ }),
    ).toHaveAttribute('aria-current', 'page')
    await list.getByRole('link', { name: /Rantatie/ }).click()
    await expect(
      page.getByRole('heading', { level: 1, name: 'Rantatie 15 C 21' }),
    ).toBeVisible()
    await expect(list.getByRole('link', { name: /Rantatie/ })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(
      list.getByRole('link', { name: /Koivupolku/ }),
    ).not.toHaveAttribute('aria-current')
    await expect(page).toHaveURL(new RegExp(`year=${year}$`))
  })

  test.describe('on a small laptop', () => {
    test.use({ viewport: { width: 1100, height: 800 } })

    test('The details and the rows side by side on a small laptop', async ({
      page,
    }) => {
      const id = await ownerWithFlat(page)
      await page.goto(`/year-summary/${id}`)
      await waitForHydration(page)
      const [a, b] = await Promise.all([box(details(page)), box(rows(page))])

      expect(a.y).toBe(b.y)
      expect(a.x + a.width).toBeLessThan(b.x)
      expect(a.width).toBeCloseTo(b.width, 0)
      await noSideScroll(page)
    })
  })
})

test.describe('The statistics figures in one table', () => {
  test('The figures in one table', async ({ page }) => {
    const email = uniqueEmail('tilasto')
    await signIn(page, email, 'Annika')
    await setPlus(page.request, email)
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
    const table = allFiguresTable(page)
    await expect(table).toBeVisible()
    const headings = table.getByRole('columnheader')
    await expect(headings.nth(-2)).toHaveText(monthColumn(last))
    await expect(headings.last()).toHaveText('Total')
    await expect(table.getByRole('rowheader')).toHaveText([
      'Rent payments',
      'Income',
      'Maintenance charge',
      'Annual repairs',
      'Costs',
      'Net result',
    ])
    // The newest month and the total, whatever months come before.
    const newest = [
      '€890.00',
      '€890.00',
      '€200.00',
      '€120.00',
      '€320.00',
      '€570.00',
    ]
    for (const [i, row] of (await table.getByRole('row').all())
      .slice(1)
      .entries()) {
      const cells = row.getByRole('cell')
      await expect(cells.nth(-2)).toHaveText(newest[i])
      await expect(cells.last()).toHaveText(newest[i])
    }
  })

  test('The years in one table', async ({ page }) => {
    const email = uniqueEmail('tilasto')
    await signIn(page, email, 'Annika')
    await setPlus(page.request, email)
    const [year, month] = todayInFinland().split('-').map(Number)
    await addFlat(page, {
      ...kuusikuja,
      ownedSince: `01/01/${String(year - 2)}`,
    })
    const id = await flatId(page, kuusikuja.streetAddress)
    await logEntry(page, id, {
      category: 'Insurance',
      amount: '40',
      date: `10/01/${String(year - 2)}`,
    })
    await openStatistics(page)
    await showYears(page)
    const headings = allFiguresTable(page).getByRole('columnheader')
    // In January the current year has no full month, so it has no column.
    await expect(headings).toHaveText([
      'Category',
      String(year - 2),
      String(year - 1),
      ...(month > 1 ? [new RegExp(`^${String(year)}\\b.`)] : []),
      'Total',
    ])
  })
})

test.describe('The figures of a chart as a table', () => {
  test('No table buttons beside the one table', async ({ page }) => {
    const email = uniqueEmail('tilasto')
    await signIn(page, email, 'Annika')
    await setPlus(page.request, email)
    await flatWithRent(page, { months: 2 })
    await openStatistics(page)
    await expect(allFiguresTable(page)).toBeVisible()
    const button = (section: Locator) =>
      section.getByRole('button', { name: 'Show the figures as a table' })
    await expect(button(netResult(page))).toBeHidden()
    await expect(button(incomeAndCosts(page))).toBeHidden()
    await expect(button(rentAndCharges(page))).toBeVisible()
  })
})

test.describe('The statistics page on wide screens', () => {
  /** A Plus owner with a let flat and the rent of the last two months. */
  async function ownerWithRent(page: Page) {
    const email = uniqueEmail('tilasto')
    await signIn(page, email, 'Annika')
    await setPlus(page.request, email)
    await flatWithRent(page, { months: 2 })
    await openStatistics(page)
  }

  test('The statistics side by side on a laptop', async ({
    page,
  }, testInfo) => {
    await ownerWithRent(page)
    const net = await box(netResult(page))
    const breakdown = await box(incomeAndCosts(page))
    const table = await box(allFiguresTable(page))
    const rent = await box(rentAndCharges(page))
    const occupancy = await box(
      page.getByRole('region', { name: 'Occupancy rate' }),
    )
    // The net result and the income and costs start at the same height.
    expect(Math.abs(net.y - breakdown.y)).toBeLessThanOrEqual(1)
    expect(net.x).toBeLessThan(breakdown.x)
    // The table is under both, the rent and charges under the table.
    expect(table.y).toBeGreaterThanOrEqual(
      Math.max(net.y + net.height, breakdown.y + breakdown.height) - 1,
    )
    expect(rent.y).toBeGreaterThanOrEqual(table.y + table.height - 1)
    // The rent and charges on the left, the occupancy rate on the right.
    expect(Math.abs(rent.x - net.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(occupancy.x - breakdown.x)).toBeLessThanOrEqual(1)
    expect(Math.abs(occupancy.y - rent.y)).toBeLessThanOrEqual(1)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'statistics, laptop')
  })

  test('the flats left out are right under the rates', async ({ page }) => {
    await ownerWithRent(page)
    // A flat with nothing recorded is left out of the figures.
    await addFlat(page, { ...kuusikuja, streetAddress: 'Rantatie 15 C 21' })
    await openStatistics(page)
    await chooseFlat(page, kuusikuja.streetAddress)
    const rent = await box(rentAndCharges(page))
    const rates = await box(
      page.getByRole('region', { name: 'Occupancy rate' }),
    )
    const leftOut = await box(
      page.getByRole('region', { name: 'Not in the figures' }),
    )
    // The rent card is taller than the rates, and leaves no gap under them.
    expect(rent.height).toBeGreaterThan(rates.height * 2)
    expect(Math.abs(leftOut.x - rates.x)).toBeLessThanOrEqual(1)
    const gap = leftOut.y - (rates.y + rates.height)
    expect(gap).toBeGreaterThanOrEqual(0)
    expect(gap).toBeLessThanOrEqual(16)
  })

  test.describe('On a large screen', () => {
    test.use({ viewport: { width: 1920, height: 1080 } })

    test('The statistics column on a large screen', async ({ page }) => {
      await ownerWithRent(page)
      const main = await box(page.getByRole('main'))
      const { left, right } = await space(page)
      expect(main.width).toBeLessThanOrEqual(1600)
      expect(main.width).toBeGreaterThan(1500)
      expectCentred(main, left, right)
      await noSideScroll(page)
    })

    test("Chart text at the phone's size", async ({ page }) => {
      await ownerWithRent(page)
      const chart = netResult(page).getByRole('img')
      const label = chart.locator('text').first()
      const wideChart = await box(chart)
      const wideLabel = await box(label)
      await page.setViewportSize({ width: 390, height: 844 })
      // The chart is drawn again at the width of its new box.
      await expect
        .poll(async () => (await box(chart)).width)
        .toBeLessThan(wideChart.width)
      await expect
        .poll(async () =>
          Math.abs((await box(label)).height - wideLabel.height),
        )
        .toBeLessThanOrEqual(1)
    })
  })
})

test.describe('The rent payments as a table on wide screens', () => {
  const lastYear = String(new Date().getFullYear() - 1)

  /** Last year from October: October paid, November in part, December not. */
  async function openAutumn(page: Page) {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, {
      ...aino,
      contractMade: `01/09/${lastYear}`,
      start: `01/10/${lastYear}`,
    })
    const tenancy = await currentTenancyId(page, id)
    await openRentMonth(page, id, tenancy, `${lastYear}-10`)
    await recordPayment(page, { paidOn: `05/10/${lastYear}` })
    await expect(rentRow(page, 'October')).toContainText('€890.00')
    await openRentMonth(page, id, tenancy, `${lastYear}-11`)
    await recordPayment(page, { amount: '500', paidOn: `04/11/${lastYear}` })
    await expect(rentRow(page, 'November')).toContainText('€500.00')
    await openRentPayments(page, id, lastYear)
    return { id, tenancy }
  }

  const monthPanel = (page: Page, month: string) =>
    page.getByRole('region', { name: `${month} rent`, exact: true })

  /** No column of the table is cut off. */
  async function expectWhole(table: Locator) {
    await expect(table).toBeVisible()
    const clipped = await table.evaluate(
      ({ scrollWidth, clientWidth }) => scrollWidth - clientWidth,
    )
    expect(clipped).toBeLessThanOrEqual(0)
  }

  test('The months in a table', async ({ page }, testInfo) => {
    await openAutumn(page)

    const rows = rentTable(page).getByRole('row')
    await expect(rows).toHaveCount(5)
    await expect(rows.nth(1).getByRole('rowheader')).toHaveText('December')
    await expect(rows.nth(1).getByRole('cell')).toHaveText([
      `05/12/${lastYear}`,
      '–',
      'Late',
      '€0.00',
    ])
    await expect(rows.nth(2).getByRole('cell')).toHaveText([
      `05/11/${lastYear}`,
      `04/11/${lastYear}`,
      'Partly paid',
      '€500.00',
    ])
    await expect(rows.nth(3).getByRole('cell')).toHaveText([
      `05/10/${lastYear}`,
      `05/10/${lastYear}`,
      'Paid',
      '€890.00',
    ])
    await expect(rows.nth(4)).toContainText('€1,390.00')
    await expect(page.getByRole('list', { name: 'Months' })).toBeHidden()
    // The rent received is beside the table, level with its top.
    const table = await box(rentTable(page))
    const received = await box(
      page.getByRole('region', { name: `Rent received in ${lastYear}` }),
    )
    expect(received.x).toBeGreaterThanOrEqual(table.x + table.width)
    expect(Math.abs(received.y - table.y)).toBeLessThanOrEqual(1)
    await expectWhole(rentTable(page))
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'rent payments, laptop')
  })

  test('the whole table fits in Finnish with two tenants', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, {
      ...aino,
      contractMade: `01/01/${lastYear}`,
      start: `01/01/${lastYear}`,
      ending: {
        by: 'Tenant',
        noticeDate: `10/08/${lastYear}`,
        lastDay: `30/09/${lastYear}`,
      },
    })
    await addTenant(page, id, {
      name: 'Mikko Lehtinen',
      start: `01/10/${lastYear}`,
      rent: '910',
    })
    const tenancy = await currentTenancyId(page, id)
    // The widest status, with a payment date.
    await openRentMonth(page, id, tenancy, `${lastYear}-11`)
    await recordPayment(page, { amount: '500', paidOn: `04/11/${lastYear}` })
    await expect(rentRow(page, 'November')).toContainText('€500.00')
    await page.goto('/account')
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Suomi' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', 'fi')
    await openRentPayments(page, id, lastYear)

    const table = page.getByRole('region', {
      name: 'Kuukausien vuokranmaksut taulukkona',
    })
    await expect(
      table.getByRole('row').filter({ hasText: 'Marraskuu' }),
    ).toContainText('Mikko')
    await expect(
      table.getByRole('row').filter({ hasText: 'Syyskuu' }),
    ).toContainText('Aino')
    await expectWhole(table)
    await noSideScroll(page)
  })

  test('Going through the months', async ({ page }, testInfo) => {
    const { id, tenancy } = await openAutumn(page)
    await rentRow(page, 'November').getByRole('link').click()

    await expect(monthPanel(page, 'November')).toContainText('€390.00')
    await expect(page).toHaveURL(
      new RegExp(`/properties/${id}/rent/${tenancy}/${lastYear}-11`),
    )
    await expect(rentRow(page, 'November').getByRole('link')).toHaveAttribute(
      'aria-current',
      'true',
    )
    const table = await box(rentTable(page))
    expect((await box(monthPanel(page, 'November'))).x).toBeGreaterThanOrEqual(
      table.x + table.width,
    )
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'month beside the rent payments')

    // A click anywhere on the row opens the month too.
    await rentRow(page, 'December').getByRole('cell').last().click()
    await expect(monthPanel(page, 'December')).toBeVisible()
    await expect(monthPanel(page, 'November')).toHaveCount(0)
    await expect(page).toHaveURL(new RegExp(`/${lastYear}-12`))
  })

  test('Recording a payment beside the table', async ({ page }) => {
    await openAutumn(page)
    await rentRow(page, 'December').getByRole('link').click()
    await expect(monthPanel(page, 'December')).toBeVisible()
    const url = page.url()
    await recordPayment(page, {})

    await expect(rentRow(page, 'December')).toContainText('Paid')
    await expect(rentRow(page, 'December')).toContainText('€890.00')
    expect(page.url()).toBe(url)
  })

  test('a month chosen low in a long table opens in view', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, {
      ...aino,
      contractMade: `01/01/${lastYear}`,
      start: `01/01/${lastYear}`,
    })
    await page.setViewportSize({ width: 1280, height: 400 })
    await openRentPayments(page, id, lastYear)
    const january = rentRow(page, 'January').getByRole('link')
    await january.scrollIntoViewIfNeeded()
    await january.click()

    const panel = monthPanel(page, 'January')
    await expect(
      panel.getByRole('heading', { name: 'January rent', exact: true }),
    ).toBeInViewport({ ratio: 1 })
    // The year's figures are below the panel, not under it.
    const received = page.getByRole('region', {
      name: `Rent received in ${lastYear}`,
    })
    await received.scrollIntoViewIfNeeded()
    await expect(received).toBeInViewport()
    const shown = await box(panel)
    expect((await box(received)).y).toBeGreaterThanOrEqual(
      shown.y + shown.height,
    )

    // Another month opens from its top, not where this one was scrolled to.
    await rentRow(page, 'February').getByRole('link').click()
    await expect(
      monthPanel(page, 'February').getByRole('heading', {
        name: 'February rent',
        exact: true,
      }),
    ).toBeInViewport({ ratio: 1 })
  })

  test("Closing a month's payments", async ({ page }) => {
    const { id } = await openAutumn(page)
    await rentRow(page, 'November').getByRole('link').click()
    await monthPanel(page, 'November')
      .getByRole('button', { name: 'Close' })
      .click()

    await expect(page).toHaveURL(
      new RegExp(`/properties/${id}/rent\\?year=${lastYear}$`),
    )
    await expect(monthPanel(page, 'November')).toHaveCount(0)
    await expect(rentTable(page)).toBeVisible()
  })
})

/** Closes an open form without saving. */
async function closeForm(page: Page) {
  const close = page.getByRole('button', { name: 'Close', exact: true })
  await expect(close).toBeVisible()
  await waitForHydration(page)
  await close.click()
}

/** The page shows the year, by its button and its address. */
async function expectYear(page: Page, year: number) {
  await expect(
    page.getByRole('button', { name: String(year), exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')
  await expect(page).toHaveURL(new RegExp(`\\?year=${String(year)}$`))
}

test.describe('The charges and their months on one page on wide screens', () => {
  const lastYear = new Date().getFullYear() - 1
  const october = `01/10/${String(lastYear)}`

  /** A maintenance charge and Putkiremontti from last year's October. */
  async function withCharges(page: Page) {
    const id = await ownerWithFlat(page)
    await openAmounts(page, id)
    await setAmount(page, 'Maintenance charge', '214', october)
    await addFinancingCharge(page, 'Putkiremontti', '86', october)
    return id
  }

  const table = (page: Page) =>
    page.getByRole('region', { name: 'Charges by month' })
  const chooseLastYear = (page: Page) =>
    page.getByRole('button', { name: String(lastYear), exact: true }).click()

  test('The amounts and the months side by side', async ({
    page,
  }, testInfo) => {
    await withCharges(page)
    await chooseLastYear(page)

    await expect(page).toHaveURL(
      new RegExp(`/amounts\\?year=${String(lastYear)}$`),
    )
    const rows = table(page).getByRole('row')
    await expect(rows).toHaveCount(5)
    await expect(rows.first()).toContainText('Putkiremontti')
    for (const [i, month] of ['December', 'November', 'October'].entries()) {
      await expect(rows.nth(i + 1).getByRole('rowheader')).toContainText(month)
      await expect(rows.nth(i + 1).getByRole('cell')).toHaveText([
        '€214.00',
        '€86.00',
        '€300.00',
      ])
    }
    await expect(rows.last().getByRole('cell')).toHaveText([
      '€642.00',
      '€258.00',
      '€900.00',
    ])
    await expect(page.getByRole('list', { name: 'Months' })).toBeHidden()
    const change = page.getByRole('button', {
      name: 'Change: Maintenance charge',
    })
    const button = await box(change)
    expect(button.x + button.width).toBeLessThanOrEqual(
      (await box(table(page))).x,
    )
    await fits(table(page))
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'charges, laptop')
  })

  test('The charges page has the amounts beside it', async ({ page }) => {
    const id = await withCharges(page)
    await page.goto(`/properties/${id}/charges`)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Charges', exact: true }),
    ).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(
      page.getByRole('button', { name: 'Change: Maintenance charge' }),
    ).toBeVisible()
    await expect(table(page)).toBeVisible()
  })

  test('A one-off month in the table', async ({ page }) => {
    await withCharges(page)
    await setOneOffCharge(page, {
      charge: 'Maintenance charge',
      month: 'November',
      year: lastYear,
      amount: '0',
      note: 'Vastikevapaa kuukausi',
    })
    await chooseLastYear(page)
    const rows = table(page).getByRole('row')
    await expect(rows).toHaveCount(6)
    await expect(rows.nth(2).getByRole('cell')).toHaveText([
      '€0.00',
      '€86.00',
      '€86.00',
    ])
    await expect(rows.nth(3)).toContainText('One-off month, usually €214.00')
    await expect(rows.nth(3)).toContainText('Vastikevapaa kuukausi')
  })

  test('Choosing a year of the charges keeps the focus', async ({ page }) => {
    await withCharges(page)
    const button = page.getByRole('button', {
      name: String(lastYear),
      exact: true,
    })
    await button.press('Enter')
    await expect(table(page).getByRole('row')).toHaveCount(5)
    await expect(page).toHaveURL(new RegExp(`year=${String(lastYear)}$`))
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(button).toBeFocused()
  })

  test('Changing a charge returns to the year shown', async ({ page }) => {
    await withCharges(page)
    await chooseLastYear(page)
    await expect(table(page).getByRole('row')).toHaveCount(5)
    await setAmount(
      page,
      'Maintenance charge',
      '220',
      `01/12/${String(lastYear)}`,
    )
    // December, its change, November, October, the heading and the sums.
    await expect(table(page).getByRole('row')).toHaveCount(6)
    await expect(table(page)).toContainText('€220.00')
    await expectYear(page, lastYear)

    for (const opener of [
      'Add a one-off month',
      'Set: Treatment by the housing company',
      'Change: Putkiremontti',
      'Add financing charge',
    ]) {
      await page.getByRole('button', { name: opener, exact: true }).click()
      await closeForm(page)
      await expectYear(page, lastYear)
    }
  })

  test('No charges on a wide screen', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}/charges`)
    await expect(
      page.getByRole('button', { name: 'Set: Maintenance charge' }),
    ).toBeVisible()
    await expect(table(page)).toHaveCount(0)
    await expect(page.getByText('No charges set')).toBeHidden()
    // Alone, the amounts aren't squeezed into the column beside a table.
    const card = page.getByRole('region', {
      name: 'Maintenance charge',
      exact: true,
    })
    expect((await box(card)).width).toBeGreaterThan(600)
  })
})

test.describe('The usage charges and their months on one page on wide screens', () => {
  const lastYear = new Date().getFullYear() - 1
  const table = (page: Page) =>
    page.getByRole('region', { name: 'Usage charges by month' })
  const add = (page: Page) =>
    page.getByRole('link', { name: 'Add a usage charge' })

  test('The usage charges and the months side by side', async ({
    page,
  }, testInfo) => {
    const id = await ownerWithFlat(page)
    const from = `01/10/${String(lastYear)}`
    await addUsageCharge(page, id, { kind: 'Water charge', amount: '22', from })
    await addUsageCharge(page, id, {
      kind: 'Parking space',
      amount: '15',
      from,
    })
    await openUsageCharges(page, id)
    await page
      .getByRole('button', { name: String(lastYear), exact: true })
      .click()

    await expect(page).toHaveURL(
      new RegExp(`/usage-charges\\?year=${String(lastYear)}$`),
    )
    const rows = table(page).getByRole('row')
    await expect(rows).toHaveCount(5)
    // Two charges of the same start are in no set order.
    const water =
      (await rows.first().getByRole('columnheader').nth(2).textContent()) ===
      'Water charge'
    const inOrder = (a: string, b: string) => (water ? [a, b] : [b, a])
    for (const [i, month] of ['December', 'November', 'October'].entries()) {
      await expect(rows.nth(i + 1).getByRole('rowheader')).toHaveText(
        `${month}Vacant`,
      )
      await expect(rows.nth(i + 1).getByRole('cell')).toHaveText([
        '1',
        ...inOrder('€22.00', '€15.00'),
        '€37.00',
      ])
    }
    await expect(rows.last().getByRole('cell')).toHaveText([
      '',
      ...inOrder('€66.00', '€45.00'),
      '€111.00',
    ])
    // At the top, and not in a bar at the bottom.
    await expect(add(page)).toHaveCount(1)
    await expect(
      page.locator('header').and(page.locator(':has(h1)')),
    ).toContainText('Add a usage charge')
    await expect(
      page.getByRole('link', { name: 'Change the usage charge: Water charge' }),
    ).toBeVisible()
    await fits(table(page))
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'usage charges, laptop')
  })

  test('Choosing a year of the usage charges keeps the focus', async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await addUsageCharge(page, id, {
      kind: 'Water charge',
      amount: '22',
      from: `01/10/${String(lastYear)}`,
    })
    await openUsageCharges(page, id)
    const button = page.getByRole('button', {
      name: String(lastYear),
      exact: true,
    })
    await button.press('Enter')
    await expect(table(page).getByRole('row')).toHaveCount(5)
    await expect(page).toHaveURL(new RegExp(`year=${String(lastYear)}$`))
    await expect(button).toHaveAttribute('aria-pressed', 'true')
    await expect(button).toBeFocused()
  })

  test('Changing a usage charge returns to the year shown', async ({
    page,
  }) => {
    const id = await ownerWithFlat(page)
    await addUsageCharge(page, id, {
      kind: 'Water charge',
      amount: '22',
      from: `01/10/${String(lastYear)}`,
    })
    await openUsageCharges(page, id)
    await page
      .getByRole('button', { name: String(lastYear), exact: true })
      .click()
    await expect(table(page).getByRole('row')).toHaveCount(5)
    await page
      .getByRole('link', { name: 'Change the usage charge: Water charge' })
      .click()
    await waitForHydration(page)
    await page.getByRole('textbox', { name: /amount/i }).fill('25')
    await page
      .getByRole('textbox', { name: 'Valid from' })
      .fill(`01/12/${String(lastYear)}`)
    await page.getByRole('button', { name: /^Save/ }).click()
    await expect(table(page).getByRole('row')).toHaveCount(6)
    await expect(table(page)).toContainText('€25.00')
    await expectYear(page, lastYear)

    for (const opener of [
      add(page),
      page.getByRole('link', { name: 'Add a one-off month' }),
    ]) {
      await opener.click()
      await closeForm(page)
      await expectYear(page, lastYear)
    }
  })

  test('No usage charges on a wide screen', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await page.goto(`/properties/${id}/usage-charges/months`)
    const none = page
      .getByText('The flat has no usage charges.')
      .filter({ visible: true })
    await expect(none).toHaveCount(1)
    await expect(add(page)).toBeVisible()
    await expect(table(page)).toHaveCount(0)
    // Alone, the content isn't squeezed into the column beside a table.
    expect((await box(none)).width).toBeGreaterThan(600)
  })
})

/** Four flats, the second with a tenant from today. */
async function fourFlatsOneLet(page: Page) {
  await fourFlatCards(page)
  const id = await flatId(page, 'Koivupolku 7 A 4')
  const today = new Date()
  const start = [today.getDate(), today.getMonth() + 1]
    .map((n) => String(n).padStart(2, '0'))
    .concat(String(today.getFullYear()))
    .join('/')
  await addTenant(page, id, { ...aino, contractMade: start, start })
  await page.goto('/')
  await waitForHydration(page)
}

test.describe('The flats list on wide screens', () => {
  const summary = (page: Page) => page.getByRole('region', { name: / rent$/ })

  test("The month's rent beside the flats", async ({ page }, testInfo) => {
    await fourFlatsOneLet(page)
    const [a, b, c] = await Promise.all(
      FOUR_FLATS.slice(0, 3).map((address) => box(card(page, address))),
    )
    const rent = await box(summary(page))

    expect(b.y).toBe(a.y)
    expect(c.y).toBeGreaterThan(a.y)
    expect(rent.y).toBe(a.y)
    expect(rent.x).toBeGreaterThanOrEqual(b.x + b.width)
    await noSideScroll(page)
    await checkAccessibility(page, testInfo, 'flats list with rent, laptop')
  })

  test('The attention card without a rent summary', async ({ page }) => {
    const email = uniqueEmail('huomio')
    await signIn(page, email)
    await addFlat(page, kuusikuja)
    const flat = await box(card(page, 'Kuusikuja 3 B 12'))
    const attention = await box(attentionCard(page))

    // No tenant, so no rent summary: the card is alone in the right column.
    await expect(summary(page)).toHaveCount(0)
    expect(attention.x).toBeGreaterThanOrEqual(flat.x + flat.width)
    expect(attention.y).toBe(flat.y)
    await noSideScroll(page)
  })

  test('Adding a flat from beside the title', async ({ page }) => {
    await fourFlatCards(page)
    // The one beside the title is the only one: the header with the logo and
    // its own link isn't shown.
    await expect(page.locator('header')).toBeHidden()
    await expect(page.getByRole('link', { name: 'Add flat' })).toHaveCount(1)
    const add = page.getByRole('main').getByRole('link', { name: 'Add flat' })
    const title = await box(page.getByRole('heading', { level: 1 }))
    const button = await box(add)
    expect(button.x).toBeGreaterThan(title.x + title.width)
    expect(button.y).toBeLessThan(title.y + title.height)
    await add.click()
    await expect(page).toHaveURL(/\/properties\/new$/)
  })
})

test.describe('The flat details page in two columns on wide screens', () => {
  test('The rent and the latest entries side by side', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await addTenant(page, id, aino)
    await page.goto(`/properties/${id}`)
    await waitForHydration(page)

    const at = (name: string | RegExp) =>
      box(page.getByRole('region', { name, exact: true }))
    const flat = await at('Kuusikuja 3 B 12')
    const rent = await at(/ rent$/)
    const latest = await at('Latest entries')
    const documents = await at('Documents')
    expect(rent.y).toBeGreaterThanOrEqual(flat.y + flat.height)
    expect(rent.x).toBe(flat.x)
    expect(latest.x).toBeGreaterThanOrEqual(rent.x + rent.width)
    expect(latest.y).toBe(rent.y)
    expect(latest.x + latest.width).toBe(flat.x + flat.width)
    expect(documents.x).toBe(latest.x)
    expect(documents.y).toBeGreaterThanOrEqual(latest.y + latest.height)
    await noSideScroll(page)
  })
})
