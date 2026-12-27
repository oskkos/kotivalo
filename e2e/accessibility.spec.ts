import { expect, test, type Page, type TestInfo } from '@playwright/test'
import { addEndedTenancy, endedTenancyId } from './support/deposits'
import { addDocument, pdfFile } from './support/documents'
import { addFlat, flatId, kuusikuja } from './support/flats'
import { currentTenancyId } from './support/rent-payments'
import { coOwned, ownerWithFlat } from './support/sharing'
import {
  enterCode,
  requestCode,
  signIn,
  uniqueEmail,
  useOwnClientIp,
  waitForHydration,
} from './support/sign-in'
import { addTenant } from './support/tenancies'
import { logEntry } from './support/transactions'
import { addUsageCharge } from './support/usage-charges'
import { setAmount, setOneOffCharge } from './support/amounts'
import { analyzeAccessibility, checkAccessibility } from './support/axe'
import { addContact, writeNotes } from './support/building-info'
import { setPlus, setPlusOf } from './support/plus'
import { ask, FRIDGE, openTaxHelp, readyQuestion } from './support/tax-help'
import {
  flatWithRent,
  incomeAndCosts,
  netResult,
  openStatistics,
  openTable,
  rentAndCharges,
  showYears,
} from './support/statistics'

// Pages made in the test: no app and no sign-in, so these test the helper's
// sorting and nothing else.
const page = (body: string) =>
  `<!doctype html><html lang="en"><head><title>Test</title></head><body><main>${body}</main></body></html>`

test.describe('Which axe findings fail the check', () => {
  test('An unnamed button fails the check', async ({ page: browserPage }) => {
    await browserPage.setContent(page('<h1>Test</h1><button></button>'))
    const { blocking } = await analyzeAccessibility(browserPage)
    expect(blocking.map((finding) => finding.id)).toContain('button-name')
  })

  test('A skipped heading level is only reported', async ({
    page: browserPage,
  }, testInfo) => {
    await browserPage.setContent(page('<h1>Test</h1><h3>Skipped</h3>'))
    await checkAccessibility(browserPage, testInfo, 'skipped heading')
    const attachment = testInfo.attachments.find((item) =>
      item.name.startsWith('axe '),
    )
    expect(attachment?.body?.toString()).toContain('heading-order')
  })
})

type Scan = (label: string, path?: string) => Promise<void>

/**
 * Runs a walk once with the device in the light scheme and once in the dark
 * one (the appearance stays "same as the device"). `scan` goes to a path when
 * it has one and then checks the page as it is.
 */
async function inBothSchemes(
  page: Page,
  testInfo: TestInfo,
  walk: (scan: Scan) => Promise<void>,
) {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await walk(async (label, path) => {
      if (path !== undefined) {
        await page.goto(path)
      }
      await expect(page.getByRole('heading').first()).toBeVisible()
      await checkAccessibility(page, testInfo, `${label}, ${colorScheme}`)
    })
  }
}

const year = new Date().getFullYear()

const statement = pdfFile('statement.pdf')

test.describe('Automated accessibility check of the pages', () => {
  test('The signed-out pages pass axe', async ({ page }, testInfo) => {
    await useOwnClientIp(page)
    await inBothSchemes(page, testInfo, async (scan) => {
      await page.context().clearCookies()
      await scan('front page', '/')
      await page.goto('/sign-in')
      await scan('sign-in, email step')
      await requestCode(page, uniqueEmail('axe'))
      await scan('sign-in, code step')
      await scan('offline', '/offline')
      // A first sign-in ends on the name step.
      await enterCode(page, uniqueEmail('axe-new'))
      await expect(page).toHaveURL(/\/welcome/)
      await scan('welcome')
    })
  })

  test('The flats pages pass axe', async ({ page }, testInfo) => {
    await signIn(page, uniqueEmail('axe-flats'), 'Annika')
    await inBothSchemes(page, testInfo, async (scan) => {
      await scan('empty flats list', '/')
    })
    await addFlat(page, { ...kuusikuja, ownedSince: '12/06/2022' })
    const id = await flatId(page, kuusikuja.streetAddress)
    await inBothSchemes(page, testInfo, async (scan) => {
      await scan('flats list', '/')
      await scan('new flat form', '/properties/new')
      await scan('flat details', `/properties/${id}`)
      await scan('edit flat form', `/properties/${id}/edit`)
      await scan('sharing', `/properties/${id}/sharing`)
      await page.goto(`/properties/${id}`)
      await waitForHydration(page)
      await page.getByRole('button', { name: 'More actions' }).click()
      await page.getByRole('menuitem', { name: 'Archive flat' }).click()
      await expect(
        page.getByRole('dialog', { name: 'Archive the flat?' }),
      ).toBeVisible()
      await scan('archive dialog')
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toBeHidden()
    })
  })

  test('The building info pages pass axe', async ({ page }, testInfo) => {
    const id = await ownerWithFlat(page)
    await addContact(page, id, {
      kind: 'Property manager',
      name: 'Isännöinti Virtanen',
      phone: '03 765 4321',
      website: 'https://portaali.example.fi',
    })
    await writeNotes(page, id, { Sauna: 'Vuoro lauantaisin klo 18' })
    await inBothSchemes(page, testInfo, async (scan) => {
      await scan('flat details with building info', `/properties/${id}`)
      await scan('new contact form', `/properties/${id}/building/contacts/new`)
      await scan('notes form', `/properties/${id}/building/notes`)
    })
  })

  test('The tenancy pages pass axe', async ({ page }, testInfo) => {
    // Eight pages and forms in two schemes take about 30 s on CI's runners.
    test.slow()
    const id = await ownerWithFlat(page)
    await addEndedTenancy(page, id)
    const ended = await endedTenancyId(page, id)
    await addTenant(page, id, {
      name: 'Matti Virtanen',
      start: '01/01/2026',
      rent: '890',
    })
    const tenancy = await currentTenancyId(page, id)
    const base = `/properties/${id}/tenancy`
    await inBothSchemes(page, testInfo, async (scan) => {
      await scan('tenancy', base)
      await scan('ended tenancy page', `${base}/${ended}`)
      await scan('new tenant form', `${base}/new`)
      await scan('end tenancy form', `${base}/${tenancy}/end`)
      await scan('new fee form', `${base}/${tenancy}/fees/new`)
      await scan('rent change form', `${base}/${tenancy}/rent`)
      await scan(
        'one-off rent form',
        `${base}/${tenancy}/one-off?month=2026-03`,
      )
      await scan('deposit return form', `${base}/${ended}/deposit`)
      await page.goto(`/properties/${id}/rent/${tenancy}/2026-01`)
      await waitForHydration(page)
      await page.getByRole('button', { name: 'Add rent payment' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await scan('record payment dialog')
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toBeHidden()
    })
  })

  // Two tests of the same scenario, each with half of the pages, so that
  // neither runs near the test timeout on a slow CI machine.
  test.describe('Entries and rent payments', () => {
    test('The money pages pass axe', async ({ page }, testInfo) => {
      const id = await ownerWithFlat(page)
      await addTenant(page, id, {
        name: 'Matti Virtanen',
        start: '01/01/2026',
        rent: '890',
      })
      const tenancy = await currentTenancyId(page, id)
      await logEntry(page, id, {
        category: 'Insurance',
        amount: '186',
        date: `01/01/${String(year)}`,
      })
      await page
        .getByRole('link', { name: /Insurance/ })
        .first()
        .click()
      await expect(page).toHaveURL(/\/transactions\/[0-9a-f-]{36}$/)
      const entry = new URL(page.url()).pathname
      const flat = `/properties/${id}`
      await inBothSchemes(page, testInfo, async (scan) => {
        await scan('entries', `${flat}/transactions`)
        await scan('new entry form', `/transactions/new?propertyId=${id}`)
        await scan('entry details', entry)
        await scan('rent payments', `${flat}/rent`)
        await scan('month payments', `${flat}/rent/${tenancy}/2026-01`)
      })
    })
  })

  // Two tests: one walk of all seven pages went over the time limit on a slow
  // CI machine.
  test.describe('Charges', () => {
    test('The money pages pass axe', async ({ page }, testInfo) => {
      const id = await ownerWithFlat(page)
      await page.goto(`/properties/${id}/amounts`)
      await setAmount(page, 'Maintenance charge', '200', '01/01/2026')
      await setOneOffCharge(page, {
        charge: 'Maintenance charge',
        month: 'March',
        year: 2026,
        amount: '0',
      })
      const flat = `/properties/${id}`
      await inBothSchemes(page, testInfo, async (scan) => {
        await scan('charge amounts', `${flat}/amounts`)
        await scan('charges by month', `${flat}/charges`)
        await scan(
          'one-off charge form',
          `${flat}/amounts/one-off?charge=maintenance&month=2026-03`,
        )
      })
    })
  })

  test.describe('Usage charges and documents', () => {
    test('The money pages pass axe', async ({ page }, testInfo) => {
      const id = await ownerWithFlat(page)
      await addUsageCharge(page, id, {
        kind: 'Water charge',
        amount: '22',
        from: '01/01/2026',
      })
      const document = await addDocument(page, id, { file: statement })
      expect(document).not.toBe('')
      const flat = `/properties/${id}`
      await inBothSchemes(page, testInfo, async (scan) => {
        await scan('usage charges', `${flat}/usage-charges`)
        await scan('new usage charge form', `${flat}/usage-charges/new`)
        await scan('documents', `${flat}/documents`)
        await scan('new document form', `${flat}/documents/new`)
      })
    })
  })

  test('The housing company paper pages pass axe', async ({
    page,
  }, testInfo) => {
    const id = await ownerWithFlat(page, { plus: true })
    const document = await addDocument(page, id, {
      file: statement,
      kind: 'Housing company paper',
      category: 'Financial statement',
    })
    const flat = `/properties/${id}`
    await inBothSchemes(page, testInfo, async (scan) => {
      await scan(
        'new housing company paper form',
        `${flat}/documents/new?kind=housing_company&category=charges`,
      )
      // The form filled in from the file's reading, with its marks.
      await page
        .getByLabel('Take a photo or choose a file')
        .setInputFiles(statement)
      await expect(page.getByText('From the document')).toHaveCount(3, {
        timeout: 15_000,
      })
      await scan('new housing company paper form filled in')
      await scan(
        'housing company paper details',
        `${flat}/documents/${document}`,
      )
      await scan('documents by category', `${flat}/documents`)
    })
  })

  test('The statistics page passes axe', async ({ page }, testInfo) => {
    const email = uniqueEmail('tilasto')
    await signIn(page, email, 'Annika')
    await setPlus(page.request, email)
    await flatWithRent(page, { months: 2 })
    await inBothSchemes(page, testInfo, async (scan) => {
      await openStatistics(page)
      await scan('statistics')
      await openTable(netResult(page))
      await openTable(incomeAndCosts(page))
      await openTable(rentAndCharges(page))
      await scan('statistics with the tables open')
      await showYears(page)
      await scan('statistics by year')
    })
    // The introduction without Plus.
    await setPlus(page.request, email, false)
    await inBothSchemes(page, testInfo, async (scan) => {
      await openStatistics(page)
      await expect(
        page.getByRole('heading', { name: 'See how your letting is doing' }),
      ).toBeVisible()
      await scan('statistics introduction')
    })
  })

  test('The tax and account pages pass axe', async ({
    page,
    browser,
  }, testInfo) => {
    test.slow()
    // Two owners, or the sheet for choosing whose figures isn't offered.
    const { id, jussi } = await coOwned(page, browser)
    await jussi.close()
    await addTenant(page, id, {
      name: 'Matti Virtanen',
      start: '01/01/2026',
      rent: '890',
    })
    await inBothSchemes(page, testInfo, async (scan) => {
      await scan('year summary', `/year-summary?year=${String(year)}`)
      await page.getByRole('button', { name: /^Whose figures/ }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await scan('whose figures sheet')
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toBeHidden()
      await scan('form 7H', `/year-summary/${id}?year=${String(year)}`)
      await scan('account', '/account')
    })
    // The tax help: with an answer and a ready question opened, then without Plus.
    await setPlusOf(page)
    await inBothSchemes(page, testInfo, async (scan) => {
      await openTaxHelp(page)
      await ask(page, FRIDGE)
      await expect(page.getByRole('region', { name: 'Answer' })).toBeVisible()
      await readyQuestion(
        page,
        /^I bought a fridge or a washing machine/,
      ).click()
      await scan('tax help with an answer')
    })
    await setPlusOf(page, false)
    await inBothSchemes(page, testInfo, async (scan) => {
      await openTaxHelp(page)
      await scan('tax help without Plus')
    })
  })
})
