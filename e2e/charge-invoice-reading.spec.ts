import { expect, test, type Page } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import {
  addChargeInvoice,
  addUnreadChargeInvoice,
  chargeCard,
  chargeInvoiceFlat,
  chargeReadingAs,
  addChargeNotice,
  addPaperWithSummary,
  datesPart,
  expectCardRead,
  openSummaryCorrections,
  readingSwitch,
  saveSummaryCorrections,
  summaryPart,
  summaryRow,
  treatmentPart,
} from './support/charge-invoices'
import { openChangeHistory } from './support/changes'
import {
  documentDetails,
  addDocument,
  fillDocument,
  openAddDocument,
  pdfFile,
} from './support/documents'
import { chooseAndWait, largePdf, openNewEntry } from './support/receipts'
import {
  accepted,
  coOwned,
  grantRecording,
  ownerWithFlat,
} from './support/sharing'
import { waitForHydration } from './support/sign-in'
import {
  addFinancingCharge,
  openAmounts,
  setTreatment,
} from './support/amounts'
import { jpegPhoto } from './support/transactions'
import { openUsageCharges } from './support/usage-charges'

// The tests' language is English, so the app is in English. The capture
// provider answers (AI_PROVIDER `capture`); `chargeReadingAs` picks its answer.
// Its invoice: As Oy Esimerkkikatu, A 6, from 1 January 2027: maintenance
// 228,00, a financing charge 93,10, water 22,00 per occupant, telecom 6,90.

const MAINTENANCE =
  'Maintenance charge: €214.00 → €228.00/month, from 01/01/2027'
const FINANCING = 'Putkiremontti: €86.00 → €93.10/month, from 01/01/2027'
const TELECOM = 'New usage charge Tietoliikenne: €6.90/month, from 01/01/2027'
const WATER = 'Water charge: €20.00 → €22.00/occupant/month, from 01/01/2027'

test.describe('Reading a charge invoice', () => {
  test('Adding a charge invoice reads it', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await addChargeInvoice(page, id)

    await expectCardRead(page)
    const card = chargeCard(page)
    await expect(card.getByText(MAINTENANCE)).toBeVisible()
    await expect(card.getByText(FINANCING)).toBeVisible()
    await expect(card.getByText(WATER)).toBeVisible()
    await expect(card.getByText(TELECOM)).toBeVisible()
    await expect(
      card.getByRole('button', { name: 'Accept the changes' }),
    ).toBeVisible()
  })

  test('Reading a document added earlier', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addUnreadChargeInvoice(page, id)

    const card = chargeCard(page)
    await expect(card.getByText('Suggested changes')).toHaveCount(0)
    await card
      .getByRole('button', { name: 'Read with AI', exact: true })
      .click()

    await expectCardRead(page)
    await expect(card.getByText(MAINTENANCE)).toBeVisible()
    await expect(
      card.getByRole('button', { name: 'Read with AI', exact: true }),
    ).toHaveCount(0)
  })

  test('Reading a financial statement', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'financial_statement')

    await addChargeInvoice(page, id, {
      name: 'Tilinpäätös 2025',
      category: 'Financial statement',
    })

    await expect(treatmentPart(page)).toContainText('Recorded as revenue', {
      timeout: 15_000,
    })
  })

  test('The reading fills in an empty category', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await addChargeInvoice(page, id, { category: null })

    await expectCardRead(page)
    await expect(
      documentDetails(page).getByText('Charge notice or invoice'),
    ).toBeVisible()
  })

  test('A document is read once', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addChargeInvoice(page, id)
    await expectCardRead(page)

    await page.reload()
    await waitForHydration(page)

    await expect(chargeCard(page).getByText(MAINTENANCE)).toBeVisible()
    await expect(
      chargeCard(page).getByRole('button', {
        name: 'Read with AI',
        exact: true,
      }),
    ).toHaveCount(0)
  })

  test('A document of the kind Muu has no card', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await addDocument(page, id, {
      file: pdfFile('valokuvat.pdf'),
      kind: 'Other',
      name: 'Valokuvat 2026',
    })

    await expect(
      documentDetails(page).getByText('Valokuvat 2026'),
    ).toBeVisible()
    await expect(chargeCard(page)).toHaveCount(0)
  })
})

test.describe('Charge invoice reading comes with Kotivalo Plus', () => {
  test('A free user sees the Plus line', async ({ page }) => {
    const id = await chargeInvoiceFlat(page, { plus: false })

    // Without Plus the form has no switch, so the document is added as it is.
    await addChargeInvoice(page, id)

    await expect(
      chargeCard(page).getByText(
        /Kotivalo Plus summarises the housing company's papers/,
      ),
    ).toBeVisible()
    await expect(
      chargeCard(page).getByRole('button', {
        name: 'Read with AI',
        exact: true,
      }),
    ).toHaveCount(0)
  })

  test('A member with recording rights reads a charge invoice', async ({
    page,
    browser,
  }) => {
    test.slow()
    const { id, jussi } = await accepted(page, browser, { plus: true })
    await grantRecording(page, id)
    const document = await addUnreadChargeInvoice(page, id)

    await jussi.goto(`/properties/${id}/documents/${document}`)
    await waitForHydration(jussi)

    await chargeCard(jussi)
      .getByRole('button', { name: 'Read with AI', exact: true })
      .click()

    await expectCardRead(jussi)
    // The flat has no charges yet: each line is a new amount.
    await expect(
      chargeCard(jussi).getByText(
        'Maintenance charge: €228.00/month, from 01/01/2027',
      ),
    ).toBeVisible()
    await expect(chargeCard(jussi).getByText(TELECOM)).toBeVisible()
  })

  test('A member without recording rights sees no card', async ({
    page,
    browser,
  }) => {
    test.slow()
    const { id, jussi } = await accepted(page, browser, { plus: true })
    const document = await addUnreadChargeInvoice(page, id)

    await jussi.goto(`/properties/${id}/documents/${document}`)
    await waitForHydration(jussi)

    await expect(jussi.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(chargeCard(jussi)).toHaveCount(0)
  })
})

test.describe('The summary on the card', () => {
  const LOCKS = 'Lukitus uusitaan Abloy Easy -avaimilla'

  test("The card shows a notice's summary", async ({ page }, testInfo) => {
    const id = await chargeInvoiceFlat(page)

    await addChargeNotice(page, id)

    const summary = summaryPart(page)
    const points = summary.getByRole('listitem')
    await expect(points).toHaveCount(2)
    await expect(points.first()).toContainText(LOCKS)
    await expect(points.first()).toContainText('Decided')
    await expect(points.first()).toContainText('p. 1')
    await expect(points.nth(1)).toContainText('kameravalvonta')
    await expect(datesPart(page)).toHaveCount(0)
    await expect(
      chargeCard(page).getByText(/may be wrong, so check the details/),
    ).toBeVisible()
    // The summary is above what the card says of the charges.
    const above = await summary.boundingBox()
    const charges = await chargeCard(page)
      .getByText(/Charges aren't suggested from a charge notice/)
      .boundingBox()
    expect(above?.y).toBeLessThan(charges?.y ?? 0)
    await checkAccessibility(page, testInfo, 'charge notice with a summary')
  })

  test('The dates are in order', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'notice_dates')

    await addChargeInvoice(page, id, {
      name: 'Hallituksen tiedote',
      category: null,
    })

    const dates = datesPart(page).getByRole('listitem')
    await expect(dates).toHaveCount(2)
    await expect(dates.first()).toContainText('03/09/2026')
    await expect(dates.first()).toContainText('Huoneisto-ovien kuntotarkastus')
    await expect(dates.nth(1)).toContainText('08/09/2026 at 17:00')
    await expect(dates.nth(1)).toContainText('Uusien kulkutunnisteiden jako')
  })

  test('An invoice without a summary shows none', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await addChargeInvoice(page, id)

    await expectCardRead(page)
    await expect(summaryPart(page)).toHaveCount(0)
    await expect(datesPart(page)).toHaveCount(0)
    await expect(chargeCard(page).getByText(/may be wrong/)).toHaveCount(0)
  })

  test('A co-owner sees the same summary', async ({ page, browser }) => {
    test.slow()
    const { id, jussi } = await coOwned(page, browser, { plus: true })
    const document = await addChargeNotice(page, id)

    await jussi.goto(`/properties/${id}/documents/${document}`)
    await waitForHydration(jussi)

    const first = chargeCard(jussi).getByRole('listitem').first()
    await expect(first).toContainText(LOCKS)
    await expect(first).toContainText('Decided')
    await expect(first).toContainText('p. 1')
  })

  test('A member without recording rights sees no summary', async ({
    page,
    browser,
  }) => {
    test.slow()
    const { id, jussi } = await accepted(page, browser, { plus: true })
    const document = await addChargeNotice(page, id)

    await jussi.goto(`/properties/${id}/documents/${document}`)
    await waitForHydration(jussi)

    await expect(jussi.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(chargeCard(jussi)).toHaveCount(0)
    await expect(jussi.getByText(LOCKS)).toHaveCount(0)
  })
})

test.describe("Correcting a paper's summary", () => {
  const YEAR = 'Julkisivun kuntotutkimus tehdään vuonna 2025.'

  test('Correcting a wrong year', async ({ page }, testInfo) => {
    const id = await chargeInvoiceFlat(page)
    await addPaperWithSummary(page, id, 'minutes')

    await openSummaryCorrections(page)
    await checkAccessibility(page, testInfo, 'correct the summary')
    const text = summaryRow(page, 'Point 1').getByLabel('Text')
    await expect(text).toHaveValue(YEAR)
    await text.fill('Julkisivun kuntotutkimus tehdään vuonna 2027.')
    await saveSummaryCorrections(page)

    const first = summaryPart(page).getByRole('listitem').first()
    await expect(first).toContainText(
      'Julkisivun kuntotutkimus tehdään vuonna 2027.',
    )
    await expect(first).toContainText('For information')
    await expect(first).toContainText('p. 1')
    await expect(
      chargeCard(page).getByText(/The summary has been corrected/),
    ).toBeVisible()
  })

  test("Changing a point's status", async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addPaperWithSummary(page, id, 'minutes')

    await openSummaryCorrections(page)
    await summaryRow(page, 'Point 1')
      .getByRole('button', { name: 'Decided' })
      .click()
    await saveSummaryCorrections(page)

    const first = summaryPart(page).getByRole('listitem').first()
    await expect(first).toContainText('Decided')
    await expect(first).not.toContainText('For information')
  })

  test('Removing a point', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addPaperWithSummary(page, id, 'minutes')

    await openSummaryCorrections(page)
    await page.getByRole('button', { name: 'Remove point 1' }).click()
    await saveSummaryCorrections(page)

    const points = summaryPart(page).getByRole('listitem')
    await expect(points).toHaveCount(1)
    await expect(points.first()).toContainText('Putkiremontin urakkatarjoukset')
  })

  test('Correcting a date', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addPaperWithSummary(page, id, 'notice_dates')

    await openSummaryCorrections(page)
    const row = summaryRow(page, 'Date 1')
    await expect(row.getByRole('textbox', { name: 'Date' })).toHaveValue(
      '08/09/2026',
    )
    await row.getByRole('textbox', { name: 'Date' }).fill('09/09/2026')
    await row.getByLabel('Time (optional)').fill('')
    await saveSummaryCorrections(page)

    const last = datesPart(page).getByRole('listitem').nth(1)
    await expect(last).toContainText('09/09/2026')
    await expect(last).toContainText('Uusien kulkutunnisteiden jako')
    await expect(last).not.toContainText('17:00')
  })

  test('Removing everything', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addPaperWithSummary(page, id, 'minutes')

    await openSummaryCorrections(page)
    await page.getByRole('button', { name: 'Remove point 1' }).click()
    await page.getByRole('button', { name: 'Remove point 1' }).click()
    await expect(
      page.getByRole('button', { name: 'Save the summary' }),
    ).toBeFocused()
    await saveSummaryCorrections(page)

    await expect(summaryPart(page)).toHaveCount(0)
    await expect(datesPart(page)).toHaveCount(0)
    await expect(chargeCard(page).getByText(/may be wrong/)).toHaveCount(0)
    await expect(
      chargeCard(page).getByText(/No charges or financing charge treatment/),
    ).toBeVisible()
  })

  test('An empty point is not saved', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addPaperWithSummary(page, id, 'minutes')

    await openSummaryCorrections(page)
    await summaryRow(page, 'Point 1').getByLabel('Text').fill('')
    await page.getByRole('button', { name: 'Save the summary' }).click()

    await expect(page.getByText("Enter the point's text.")).toBeVisible()
    await expect(page).toHaveURL(/\/summary$/)
    await page.getByRole('button', { name: 'Close' }).click()
    await expect(summaryPart(page).getByRole('listitem')).toHaveCount(2)
    await expect(summaryPart(page)).toContainText(YEAR)
  })
})

test.describe('Choosing whether charge invoices are read', () => {
  test('The switch is on the add form for a charge invoice', async ({
    page,
  }) => {
    const id = await chargeInvoiceFlat(page)
    await page.goto(`/properties/${id}/documents/new`)
    await waitForHydration(page)
    await expect(readingSwitch(page)).toHaveCount(0)

    await page
      .getByRole('button', { name: 'Housing company paper', exact: true })
      .click()

    await expect(readingSwitch(page)).toBeChecked()
    await page.getByRole('button', { name: 'Other', exact: true }).click()
    await expect(readingSwitch(page)).toHaveCount(0)
  })

  test('Turning reading off on the add form', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await addChargeInvoice(page, id, { read: false })

    const card = chargeCard(page)
    await expect(card.getByText(/Reading with AI is off/)).toBeVisible()
    await expect(readingSwitch(page)).not.toBeChecked()
    await expect(card.getByText('Suggested changes')).toHaveCount(0)
    await page.goto(`/transactions/new?propertyId=${id}`)
    await waitForHydration(page)
    await expect(
      page.getByRole('switch', { name: 'Fill in the details with AI' }),
    ).not.toBeChecked()
  })

  test('The dialog names charge invoices', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await page.goto(`/properties/${id}/documents/new`)
    await waitForHydration(page)
    await page
      .getByRole('button', { name: 'Housing company paper', exact: true })
      .click()

    await page.getByRole('button', { name: 'How the receipt is read' }).click()

    const dialog = page.getByRole('dialog', { name: 'How the receipt is read' })
    await expect(dialog).toContainText(
      'A housing company paper is read when its file is chosen',
    )
    await expect(dialog).toContainText(
      "fills in the document's name, date and category, summarises it and suggests changes to the flat's charges",
    )
    await expect(dialog).toContainText(
      'The choice covers receipts and housing company papers',
    )
  })
})

test.describe("When a charge invoice can't be read", () => {
  test('The provider fails on a charge invoice', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addUnreadChargeInvoice(page, id)
    await chargeReadingAs(page, 'fail')

    const card = chargeCard(page)
    await card
      .getByRole('button', { name: 'Read with AI', exact: true })
      .click()

    await expect(
      card.getByText(/The document couldn't be read right now/),
    ).toBeVisible({ timeout: 15_000 })
    await expect(
      card.getByRole('button', { name: 'Read with AI', exact: true }),
    ).toBeVisible()
  })

  test("The day's readings are used up on a charge invoice", async ({
    page,
  }) => {
    test.slow()
    const id = await ownerWithFlat(page, { plus: true })
    // The allowance is shared with receipts: 20 pages, one for each photo.
    await openNewEntry(page, id)
    const photo = await jpegPhoto(page, 400, 300)
    for (let i = 0; i < 20; i += 1) {
      await chooseAndWait(page, photo)
    }

    await addChargeInvoice(page, id)

    const card = chargeCard(page)
    await card
      .getByRole('button', { name: 'Read with AI', exact: true })
      .click()
    await expect(
      card.getByText(
        /Today's readings are used up\. The document can be read again (today|tomorrow) at \d{1,2}\.\d{2}\./,
      ),
    ).toBeVisible({ timeout: 15_000 })
    await expect(
      card.getByRole('button', { name: 'Read with AI', exact: true }),
    ).toHaveCount(0)
  })

  test('A charge invoice too large to read', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await openAddDocument(page, id)
    await fillDocument(page, {
      file: largePdf(3 * 1024 * 1024),
      kind: 'Housing company paper',
      category: 'Charge notice or invoice',
      name: 'Vastikkeet 2027',
    })

    await expect(
      page.getByText(
        'The file is too large to be read. Fill in the details yourself.',
      ),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Read with AI', exact: true }),
    ).toHaveCount(0)
    await page
      .getByRole('button', { name: 'Save document', exact: true })
      .click()
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)

    const card = chargeCard(page)
    await expect(
      card.getByText(
        'The file is too large to be read. Set the charges yourself on the Charges and Usage charges pages.',
      ),
    ).toBeVisible()
    await expect(
      card.getByRole('button', { name: 'Read with AI', exact: true }),
    ).toHaveCount(0)
  })
})

test.describe('Reading a housing company paper again', () => {
  test('Reading again', async ({ page }) => {
    test.slow()
    const id = await ownerWithFlat(page, { plus: true })
    await chargeReadingAs(page, 'long_paper')
    // 12 pages of the 20 for the day, then 5 photos, leave 3 for the paper.
    await addChargeInvoice(page, id, { name: 'Kutsu 1', category: null })
    await expect(
      chargeCard(page).getByText(/The first 12 pages of the file/),
    ).toBeVisible({ timeout: 15_000 })
    await page.setExtraHTTPHeaders({ 'x-test-reading': 'receipt' })
    await openNewEntry(page, id)
    const photo = await jpegPhoto(page, 400, 300)
    for (let i = 0; i < 5; i += 1) {
      await chooseAndWait(page, photo)
    }

    await chargeReadingAs(page, 'long_paper')
    await addChargeInvoice(page, id, { name: 'Kutsu 2', category: null })

    const card = chargeCard(page)
    await expect(
      card.getByText(/The first 3 pages of the file were read because/),
    ).toBeVisible({ timeout: 15_000 })
    // Nothing is left of the day: reading again is refused as the first was.
    await card.getByRole('button', { name: 'Read with AI again' }).click()
    await expect(card.getByText(/Today's readings are used up/)).toBeVisible()
  })
})

test.describe('The charge invoice card', () => {
  test('Twelve pages were read', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'long_paper')

    await addChargeInvoice(page, id, {
      name: 'Yhtiökokouskutsu 2025',
      category: null,
    })

    const card = chargeCard(page)
    await expect(
      card.getByText(
        'The first 12 pages of the file were read. Check any later pages yourself.',
      ),
    ).toBeVisible({ timeout: 15_000 })
    await expect(
      card.getByRole('button', { name: 'Read with AI again' }),
    ).toHaveCount(0)
  })

  test('The card lists the changes', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await addChargeInvoice(page, id)

    await expectCardRead(page)
    const card = chargeCard(page)
    for (const change of [MAINTENANCE, FINANCING, WATER, TELECOM]) {
      await expect(card.getByText(change)).toBeVisible()
    }
    await expect(
      card.getByRole('button', { name: 'Accept the changes' }),
    ).toBeVisible()
    await expect(card.getByRole('button', { name: 'Correct' })).toBeVisible()
    await expect(
      card.getByText(/undone on the Charges or Usage charges page/),
    ).toBeVisible()
  })

  test('A notice points to the invoice', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'charge_notice')

    await addChargeInvoice(page, id, { name: 'Yhtiökokoustiedote 2026' })

    await expect(
      chargeCard(page).getByText(
        /Charges aren't suggested from a charge notice/,
      ),
    ).toBeVisible({ timeout: 15_000 })
    await expect(chargeCard(page).getByText('Suggested changes')).toHaveCount(0)
  })

  test('A document without charges', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'other')

    await addChargeInvoice(page, id, {
      name: 'Kuntotarkastus 2026',
      category: 'Notice',
    })

    const card = chargeCard(page)
    await expect(
      card.getByText(
        'No charges or financing charge treatment were found on the pages read.',
      ),
    ).toBeVisible({ timeout: 15_000 })
    await expect(
      card.getByText("The document doesn't give the flat's charges."),
    ).toHaveCount(0)
  })

  test('A charge paper without charges', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'other')

    await addChargeInvoice(page, id)

    await expect(
      chargeCard(page).getByText(
        "The document doesn't give the flat's charges.",
      ),
    ).toBeVisible({ timeout: 15_000 })
  })

  test('A statement shows only the treatment', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'financial_statement')

    await addChargeInvoice(page, id, {
      name: 'Tilinpäätös 2025',
      category: 'Financial statement',
    })

    const card = chargeCard(page)
    await expect(treatmentPart(page)).toBeVisible({ timeout: 15_000 })
    await expect(treatmentPart(page)).toContainText('Recorded as revenue')
    await expect(card.getByText('Suggested changes')).toHaveCount(0)
    await expect(card.getByText(/No charges or financing charge/)).toHaveCount(
      0,
    )
    await expect(card.getByText(/doesn't give the flat's charges/)).toHaveCount(
      0,
    )
  })

  test('The card says the charges are up to date', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addChargeInvoice(page, id)
    await expectCardRead(page)
    await chargeCard(page)
      .getByRole('button', { name: 'Accept the changes' })
      .click()
    await expect(
      chargeCard(page).getByText('The changes were saved.'),
    ).toBeVisible()

    await addChargeInvoice(page, id, { name: 'Vastikkeet 2027, toinen' })

    await expect(
      chargeCard(page).getByText(
        "The flat's charges are up to date with the invoice.",
      ),
    ).toBeVisible({ timeout: 15_000 })
    await expect(
      chargeCard(page).getByRole('button', { name: 'Accept the changes' }),
    ).toHaveCount(0)
  })

  test('The card is accessible in both colour schemes', async ({
    page,
  }, testInfo) => {
    const id = await chargeInvoiceFlat(page)
    await addChargeInvoice(page, id)
    await expectCardRead(page)

    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      // A fresh page, so no colour is halfway between the schemes.
      await page.reload()
      await expect(chargeCard(page).getByText(MAINTENANCE)).toBeVisible()
      await checkAccessibility(
        page,
        testInfo,
        `charge invoice card, ${colorScheme}`,
      )
    }
  })

  test('A notice with a treatment shows both parts', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await addChargeNotice(page, id)

    await expect(
      chargeCard(page).getByText(
        /Charges aren't suggested from a charge notice/,
      ),
    ).toBeVisible()
    await expect(treatmentPart(page)).toBeVisible()
  })
})

test.describe("Accepting a charge invoice's changes", () => {
  test("Accepting a new year's charges", async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addChargeInvoice(page, id)
    await expectCardRead(page)

    await chargeCard(page)
      .getByRole('button', { name: 'Accept the changes' })
      .click()

    const card = chargeCard(page)
    await expect(card.getByText('The changes were saved.')).toBeVisible()
    // The card is computed again from the new charges.
    await expect(
      card.getByText("The flat's charges are up to date with the invoice."),
    ).toBeVisible()
    await expect(
      card.getByRole('button', { name: 'Accept the changes' }),
    ).toHaveCount(0)

    await openAmounts(page, id)
    await expect(page.getByText('€228.00/month')).toBeVisible()
    await expect(page.getByText('From 01/01/2027').first()).toBeVisible()
    await openUsageCharges(page, id)
    await expect(page.getByText('Tietoliikenne').first()).toBeVisible()
  })
})

// The correction page: `Correct` on the card.
const correct = (page: Page) =>
  chargeCard(page).getByRole('button', { name: 'Correct', exact: true })

const saveCorrections = (page: Page) =>
  page.getByRole('button', { name: 'Save corrections' })

test.describe("Correcting a charge invoice's reading", () => {
  test('Choosing the charge of a line', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await openAmounts(page, id)
    await addFinancingCharge(page, 'Julkisivu', '42,00', '01/01/2026')
    await addFinancingCharge(page, 'Hissi', '24,00', '01/01/2026')
    await chargeReadingAs(page, 'charge_invoice_two_financing')
    await addChargeInvoice(page, id)
    await expect(
      chargeCard(page).getByText(/Pääomavastike 4: choose under Correct/),
    ).toBeVisible({ timeout: 15_000 })
    await expect(
      chargeCard(page).getByRole('button', { name: 'Accept the changes' }),
    ).toHaveCount(0)

    await correct(page).click()
    await waitForHydration(page)
    await page
      .getByRole('combobox', { name: 'Which charge: Pääomavastike 4' })
      .selectOption('Julkisivu')
    await page
      .getByRole('combobox', { name: 'Which charge: Pääomavastike 5' })
      .selectOption('Hissi')
    await saveCorrections(page).click()

    const card = chargeCard(page)
    await expect(
      card.getByText('Julkisivu: €42.00 → €45.00/month, from 01/01/2027'),
    ).toBeVisible()
    await expect(
      card.getByText('Hissi: €24.00 → €26.00/month, from 01/01/2027'),
    ).toBeVisible()
    await expect(
      card.getByRole('button', { name: 'Accept the changes' }),
    ).toBeVisible()
  })

  test('Setting a missing start', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'charge_invoice_no_start')
    await addChargeInvoice(page, id)
    await expect(
      chargeCard(page).getByText(/The period has no start date/),
    ).toBeVisible({ timeout: 15_000 })

    await correct(page).click()
    await waitForHydration(page)
    await saveCorrections(page).click()
    await expect(
      page.getByText('Choose the month the charges apply from.'),
    ).toBeVisible()
    await page.getByRole('combobox', { name: 'Month' }).selectOption('January')
    await page.getByRole('combobox', { name: 'Year' }).selectOption('2027')
    await saveCorrections(page).click()

    await expect(chargeCard(page).getByText(MAINTENANCE)).toBeVisible()
    await expect(
      chargeCard(page).getByRole('button', { name: 'Accept the changes' }),
    ).toBeVisible()
  })

  test('A checked sum allows accepting', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'charge_invoice_unbalanced')
    await addChargeInvoice(page, id)
    await expect(
      chargeCard(page).getByText(/The lines don't add up/),
    ).toBeVisible({ timeout: 15_000 })
    await expect(
      chargeCard(page).getByRole('button', { name: 'Accept the changes' }),
    ).toHaveCount(0)

    await correct(page).click()
    await waitForHydration(page)
    await saveCorrections(page).click()

    await expect(
      chargeCard(page).getByText(/The lines don't add up/),
    ).toBeVisible()
    await expect(
      chargeCard(page).getByRole('button', { name: 'Accept the changes' }),
    ).toBeVisible()
  })

  test('Leaving a line out', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addChargeInvoice(page, id)
    await expectCardRead(page)

    await correct(page).click()
    await waitForHydration(page)
    await page
      .getByRole('combobox', { name: 'Which charge: Tietoliikenne' })
      .selectOption('Not recorded')
    await saveCorrections(page).click()

    await expect(chargeCard(page).getByText(MAINTENANCE)).toBeVisible()
    await expect(chargeCard(page).getByText(TELECOM)).toHaveCount(0)
  })

  test('A correction changes no charge', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addChargeInvoice(page, id)
    await expectCardRead(page)

    await correct(page).click()
    await waitForHydration(page)
    await page
      .getByRole('textbox', { name: 'Amount (€/month): Hoitovastike A 6' })
      .fill('230,00')
    await saveCorrections(page).click()

    await expect(
      chargeCard(page).getByText(
        'Maintenance charge: €214.00 → €230.00/month, from 01/01/2027',
      ),
    ).toBeVisible()
    await openAmounts(page, id)
    await expect(page.getByText('€214.00/month').first()).toBeVisible()
    await expect(page.getByText(/€230\.00/)).toHaveCount(0)
  })

  test('The correction page is accessible in both colour schemes', async ({
    page,
  }, testInfo) => {
    const id = await chargeInvoiceFlat(page)
    await addChargeInvoice(page, id)
    await expectCardRead(page)
    await correct(page).click()
    await waitForHydration(page)
    await expect(saveCorrections(page)).toBeVisible()

    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await page.reload()
      await expect(saveCorrections(page)).toBeVisible()
      await checkAccessibility(
        page,
        testInfo,
        `charge invoice corrections, ${colorScheme}`,
      )
    }
  })

  test('Correcting is not offered without recording rights', async ({
    page,
    browser,
  }) => {
    test.slow()
    const { id, jussi } = await accepted(page, browser, { plus: true })
    const document = await addChargeInvoice(page, id)
    await expectCardRead(page)

    await jussi.goto(`/properties/${id}/documents/${document}/charges`)

    // Back on the document, without the card.
    await expect(jussi).toHaveURL(new RegExp(`/documents/${document}$`))
    await expect(chargeCard(jussi)).toHaveCount(0)
  })
})

const SENTENCE = 'Yhtiökokous päätti, että rahoitusvastikkeet tuloutetaan.'
const INCOME = 'Recorded as revenue'
const RESERVE = 'Placed in reserve'

test.describe('The financing charge treatment from a document', () => {
  test("A decided treatment differs from the flat's", async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await addChargeNotice(page, id, 'charge_notice', {
      label: RESERVE,
      from: '01/01/2025',
    })

    const part = treatmentPart(page)
    await expect(part.getByText(`“${SENTENCE}”`)).toBeVisible()
    await expect(
      part.getByText(`According to the document: ${INCOME}`),
    ).toBeVisible()
    await expect(
      part.getByText(`Flat: ${RESERVE} from 01/01/2025`),
    ).toBeVisible()
    await expect(
      part.getByRole('link', { name: 'Change the treatment' }),
    ).toBeVisible()
  })

  test('A decided treatment on a flat without one', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await addChargeNotice(page, id)

    const part = treatmentPart(page)
    await expect(
      part.getByText('No treatment is set for the flat.'),
    ).toBeVisible()
    await expect(
      part.getByRole('link', { name: 'Set the treatment' }),
    ).toBeVisible()
  })

  test("The flat's treatment matches the document", async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await addChargeNotice(page, id, 'charge_notice', {
      label: INCOME,
      from: '01/01/2026',
    })

    const part = treatmentPart(page)
    await expect(
      part.getByText("The flat's treatment matches the document."),
    ).toBeVisible()
    await expect(part.getByRole('link')).toHaveCount(0)
  })

  test('A start date before the first period', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await addChargeNotice(page, id, 'charge_notice_capitalised', {
      label: INCOME,
      from: '01/07/2027',
    })

    const part = treatmentPart(page)
    await expect(
      part.getByText('No treatment applies to the flat on 01/01/2027.'),
    ).toBeVisible()
    await expect(
      part.getByText(`The flat's latest treatment: ${INCOME} from 01/07/2027`),
    ).toBeVisible()
    await expect(
      part.getByRole('link', { name: 'Set the treatment' }),
    ).toBeVisible()
  })

  test('A start date between two periods is not offered', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await openAmounts(page, id)
    await setTreatment(page, INCOME, '01/01/2026')

    await addChargeNotice(page, id, 'charge_notice_capitalised', {
      label: RESERVE,
      from: '01/01/2028',
    })

    const part = treatmentPart(page)
    await expect(
      part.getByText(`Flat: ${INCOME} from 01/01/2026`),
    ).toBeVisible()
    await expect(
      part.getByText(`The flat's latest treatment: ${RESERVE} from 01/01/2028`),
    ).toBeVisible()
    await expect(
      part.getByText(
        "The flat's treatment on 01/01/2027 differs from the document. The treatment history can be changed only before 01/01/2026 or from 01/01/2028 onwards.",
      ),
    ).toBeVisible()
    await expect(part.getByRole('link')).toHaveCount(0)
  })

  test('A capitalised treatment is suggested', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await addChargeNotice(page, id, 'charge_notice_capitalised')

    const part = treatmentPart(page)
    await expect(
      part.getByText(`According to the document: ${RESERVE}`),
    ).toBeVisible()
    await expect(
      part.getByText('No treatment is set for the flat.'),
    ).toBeVisible()
    await expect(
      part.getByRole('link', { name: 'Set the treatment' }),
    ).toBeVisible()
  })

  test('A proposed treatment is not suggested', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await addChargeNotice(page, id, 'charge_notice_proposed')

    const part = treatmentPart(page)
    await expect(part.getByText(`“${SENTENCE}”`)).toBeVisible()
    await expect(
      part.getByText(/The document only proposes the treatment/),
    ).toBeVisible()
    await expect(part.getByRole('link')).toHaveCount(0)
  })

  test('No part without a treatment', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addChargeInvoice(page, id)

    await expectCardRead(page)

    await expect(treatmentPart(page)).toHaveCount(0)
  })

  test('The part is accessible in both colour schemes', async ({
    page,
  }, testInfo) => {
    const id = await chargeInvoiceFlat(page)
    await addChargeNotice(page, id)

    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await page.reload()
      await expect(treatmentPart(page)).toBeVisible()
      await checkAccessibility(
        page,
        testInfo,
        `charge notice treatment part, ${colorScheme}`,
      )
    }
  })
})

test.describe('Setting the treatment a document suggests', () => {
  /** A flat whose treatment is capitalised, and a notice that says income. */
  async function differing(page: Page) {
    const id = await chargeInvoiceFlat(page)
    const documentId = await addChargeNotice(page, id, 'charge_notice', {
      label: RESERVE,
      from: '01/01/2025',
    })
    return { id, documentId }
  }

  test('The form opens filled in', async ({ page }) => {
    await differing(page)

    await treatmentPart(page)
      .getByRole('link', { name: 'Change the treatment' })
      .click()
    await waitForHydration(page)

    await expect(
      page.getByRole('button', { name: INCOME, exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('textbox', { name: 'Valid from' })).toHaveValue(
      '',
    )
    await expect(page.getByText(/filled in from the document/)).toBeVisible()
  })

  test('Saving returns to the document', async ({ page }) => {
    const { id, documentId } = await differing(page)
    await treatmentPart(page)
      .getByRole('link', { name: 'Change the treatment' })
      .click()
    await waitForHydration(page)

    await page.getByRole('textbox', { name: 'Valid from' }).fill('01/01/2026')
    await page.getByRole('button', { name: 'Save treatment' }).click()

    await expect(page).toHaveURL(
      new RegExp(`/properties/${id}/documents/${documentId}$`),
    )
    await expect(
      treatmentPart(page).getByText(
        "The flat's treatment matches the document.",
      ),
    ).toBeVisible()
    await openChangeHistory(page, id)
    await expect(
      page.getByText('Financing charge treatment changed').first(),
    ).toBeVisible()
  })

  test('Saving a date before the first period leaves nothing to offer', async ({
    page,
  }) => {
    const id = await chargeInvoiceFlat(page)
    const documentId = await addChargeNotice(
      page,
      id,
      'charge_notice_capitalised',
      { label: INCOME, from: '01/07/2027' },
    )
    await treatmentPart(page)
      .getByRole('link', { name: 'Set the treatment' })
      .click()
    await waitForHydration(page)

    await page.getByRole('button', { name: 'Save treatment' }).click()

    await expect(page).toHaveURL(
      new RegExp(`/properties/${id}/documents/${documentId}$`),
    )
    const part = treatmentPart(page)
    await expect(
      part.getByText(`Flat: ${RESERVE} from 01/01/2027`),
    ).toBeVisible()
    await expect(
      part.getByText(`The flat's latest treatment: ${INCOME} from 01/07/2027`),
    ).toBeVisible()
    await expect(
      part.getByText("The flat's treatment matches the document."),
    ).toBeVisible()
    await expect(part.getByRole('link')).toHaveCount(0)
  })

  test('A start date from the document fills in the month', async ({
    page,
  }) => {
    const id = await chargeInvoiceFlat(page)
    await addChargeNotice(page, id, 'charge_notice_capitalised')

    await treatmentPart(page)
      .getByRole('link', { name: 'Set the treatment' })
      .click()
    await waitForHydration(page)

    await expect(
      page.getByRole('button', { name: RESERVE, exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('textbox', { name: 'Valid from' })).toHaveValue(
      '01/01/2027',
    )
  })

  test('Closing returns to the document', async ({ page }) => {
    const { id, documentId } = await differing(page)
    await treatmentPart(page)
      .getByRole('link', { name: 'Change the treatment' })
      .click()
    await waitForHydration(page)

    await page.getByRole('button', { name: 'Close' }).click()

    await expect(page).toHaveURL(
      new RegExp(`/properties/${id}/documents/${documentId}$`),
    )
    await expect(
      treatmentPart(page).getByText(`Flat: ${RESERVE} from 01/01/2025`),
    ).toBeVisible()
  })

  test("A value the form doesn't accept is ignored", async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await page.goto(
      `/properties/${id}/amounts/treatment?treatment=tuloutettu&from=2026-13-01`,
    )
    await waitForHydration(page)

    await expect(page.getByRole('button', { pressed: true })).toHaveCount(0)
    await expect(page.getByRole('textbox', { name: 'Valid from' })).toHaveValue(
      '',
    )
  })

  test('The form with a note is accessible in both colour schemes', async ({
    page,
  }, testInfo) => {
    await differing(page)
    await treatmentPart(page)
      .getByRole('link', { name: 'Change the treatment' })
      .click()
    await waitForHydration(page)

    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await page.reload()
      await waitForHydration(page)
      await expect(page.getByText(/filled in from the document/)).toBeVisible()
      await checkAccessibility(
        page,
        testInfo,
        `treatment form from a document, ${colorScheme}`,
      )
    }
  })
})

// The add form reads a housing company paper when its file is chosen: the
// capture's default answer is the invoice named below, dated 1 December 2026.
const PAPER_NAME = 'Vastikelasku 1/2027–12/2027'
const PAPER_DATE = '01/12/2026'
const MARK = 'From the document'

const nameField = (page: Page) => page.getByRole('textbox', { name: 'Name' })
const dateField = (page: Page) =>
  page.getByRole('textbox', { name: 'Document date' })
const marks = (page: Page) => page.getByText(MARK, { exact: true })
const kindButton = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true })
const choosePaper = (page: Page, name = 'vastikelasku_2027.pdf') =>
  page.getByLabel('Take a photo or choose a file').setInputFiles(pdfFile(name))

/** The add form on the kind *Housing company paper*, before a file is chosen. */
async function openPaperForm(page: Page, flatId: string) {
  await openAddDocument(page, flatId)
  await kindButton(page, 'Housing company paper').click()
}

/** The requests that carry a file: reading it and saving it. */
function filesSent(page: Page): () => number {
  let count = 0
  page.on('request', (request) => {
    if (
      request.method() === 'POST' &&
      (request.headers()['content-type'] ?? '').startsWith(
        'multipart/form-data',
      )
    ) {
      count += 1
    }
  })
  return () => count
}

const filled = async (page: Page) => {
  await expect(nameField(page)).toHaveValue(PAPER_NAME, { timeout: 15_000 })
}

test.describe('Filling in a document from its paper', () => {
  test('A paper fills in the document', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await openPaperForm(page, id)

    await choosePaper(page, '529605414308779.pdf')

    await filled(page)
    await expect(dateField(page)).toHaveValue(PAPER_DATE)
    await expect(kindButton(page, 'Charge notice or invoice')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(marks(page)).toHaveCount(3)
    await expect(
      page.getByText(/The details were filled in from the document/),
    ).toBeVisible()
  })

  test('A field the user changed is kept', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'slow')
    await openPaperForm(page, id)
    await choosePaper(page)

    await nameField(page).fill('Uudet vastikkeet')
    await kindButton(page, 'Minutes').click()

    await expect(dateField(page)).toHaveValue(PAPER_DATE, { timeout: 15_000 })
    await expect(nameField(page)).toHaveValue('Uudet vastikkeet')
    await expect(kindButton(page, 'Minutes')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(marks(page)).toHaveCount(1)
  })

  test('Changing a field filled in from the paper removes its mark', async ({
    page,
  }) => {
    const id = await chargeInvoiceFlat(page)
    await openPaperForm(page, id)
    await choosePaper(page)
    await filled(page)

    await nameField(page).fill('Vastikkeet 2026')

    await expect(marks(page)).toHaveCount(2)
    await expect(dateField(page)).toHaveValue(PAPER_DATE)
    await expect(kindButton(page, 'Charge notice or invoice')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  test('A file chosen before the kind waits for the button', async ({
    page,
  }) => {
    const id = await chargeInvoiceFlat(page)
    await openAddDocument(page, id)
    await choosePaper(page, 'vuokrasopimus.pdf')

    await kindButton(page, 'Housing company paper').click()

    await expect(nameField(page)).toHaveValue('vuokrasopimus')
    const read = page.getByRole('button', { name: 'Read with AI', exact: true })
    await expect(read).toBeVisible()
    await read.click()
    await filled(page)
    await expect(read).toHaveCount(0)
  })

  test("A replaced paper's reading is dropped", async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await openPaperForm(page, id)
    const today = await dateField(page).inputValue()
    await choosePaper(page)
    await filled(page)

    await chargeReadingAs(page, 'notice_no_date')
    await choosePaper(page, 'Kutsu.pdf')

    await expect(nameField(page)).toHaveValue('Pihatalkoot', {
      timeout: 15_000,
    })
    await expect(dateField(page)).toHaveValue(today)
    await expect(kindButton(page, 'None')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(marks(page)).toHaveCount(1)
  })

  test('Changing the kind and back reads once', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    const sent = filesSent(page)
    await openPaperForm(page, id)
    await choosePaper(page)
    await filled(page)

    await kindButton(page, 'Other').click()

    await expect(nameField(page)).toHaveValue(PAPER_NAME)
    await expect(dateField(page)).toHaveValue(PAPER_DATE)
    await expect(marks(page)).toHaveCount(0)
    await kindButton(page, 'Housing company paper').click()
    await expect(marks(page)).toHaveCount(3)
    await expect(kindButton(page, 'Charge notice or invoice')).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(sent()).toBe(1)
  })

  test('A document saved as another kind has no reading', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await openPaperForm(page, id)
    await choosePaper(page)
    await filled(page)
    await kindButton(page, 'Other').click()

    await page
      .getByRole('button', { name: 'Save document', exact: true })
      .click()

    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)
    await expect(
      documentDetails(page).getByText(PAPER_NAME).first(),
    ).toBeVisible()
    await expect(chargeCard(page)).toHaveCount(0)
  })
})

test.describe('What a housing company paper fills in', () => {
  test('Minutes are dated by the meeting', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'minutes')
    await openPaperForm(page, id)

    await choosePaper(page, 'pöytäkirja.pdf')

    await expect(dateField(page)).toHaveValue('07/04/2026', {
      timeout: 15_000,
    })
    await expect(nameField(page)).toHaveValue(
      'Yhtiökokouksen pöytäkirja 7.4.2026',
    )
  })

  test('A paper without a date keeps today', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'notice_no_date')
    await openPaperForm(page, id)
    const today = await dateField(page).inputValue()

    await choosePaper(page, 'tiedote.pdf')

    await expect(nameField(page)).toHaveValue('Pihatalkoot', {
      timeout: 15_000,
    })
    await expect(dateField(page)).toHaveValue(today)
    await expect(marks(page)).toHaveCount(1)
  })
})

test.describe("Saving before a paper's reading has come", () => {
  test('Saving while the paper is read', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'slow')
    await openPaperForm(page, id)
    await choosePaper(page, 'Liite 1.pdf')

    await page
      .getByRole('button', { name: 'Save document', exact: true })
      .click()

    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)
    await expect(page.getByText('Reading the document…')).toBeVisible()
    await expectCardRead(page)
    await expect(
      documentDetails(page).getByText('Liite 1').first(),
    ).toBeVisible()
    await expect(
      documentDetails(page).getByText('Charge notice or invoice'),
    ).toBeVisible()
  })

  test('Leaving the page while the paper is read', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'slow')
    await openPaperForm(page, id)
    await choosePaper(page, 'Liite 1.pdf')
    await page
      .getByRole('button', { name: 'Save document', exact: true })
      .click()
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)

    await page.getByRole('button', { name: 'Back to documents' }).click()
    await expect(page).toHaveURL(/\/documents$/)
    // The reading comes while the documents page is open.
    await page.waitForTimeout(3000)
    await page.getByText('Liite 1').first().click()

    await expectCardRead(page)
  })

  test('Reloading while the paper is read', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'slow')
    await openPaperForm(page, id)
    await choosePaper(page, 'Liite 1.pdf')
    await page
      .getByRole('button', { name: 'Save document', exact: true })
      .click()
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)

    await page.reload()
    await waitForHydration(page)

    await expect(
      chargeCard(page).getByRole('button', {
        name: 'Read with AI',
        exact: true,
      }),
    ).toBeVisible()
    await expect(chargeCard(page).getByText('Suggested changes')).toHaveCount(0)
  })
})

test.describe('Choosing whether charge invoices are read', () => {
  test('Turning reading on reads the chosen paper', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await openPaperForm(page, id)
    await readingSwitch(page).click()
    await choosePaper(page)
    await expect(nameField(page)).toHaveValue('vastikelasku_2027')

    await readingSwitch(page).click()

    await filled(page)
    await expect(dateField(page)).toHaveValue(PAPER_DATE)
  })

  test("Turning reading off drops the paper's reading", async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await openPaperForm(page, id)
    await choosePaper(page)
    await filled(page)

    await readingSwitch(page).click()
    await page
      .getByRole('button', { name: 'Save document', exact: true })
      .click()

    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)
    await expect(
      documentDetails(page).getByText(PAPER_NAME).first(),
    ).toBeVisible()
    await expect(
      documentDetails(page).getByText(PAPER_DATE).first(),
    ).toBeVisible()
    await expect(chargeCard(page).getByText('Suggested changes')).toHaveCount(0)
    await expect(
      chargeCard(page).getByText(/Reading with AI is off/),
    ).toBeVisible()
  })
})

test.describe("When a charge invoice can't be read", () => {
  test('A reading that fails on the form', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'fail')
    await openPaperForm(page, id)

    await choosePaper(page, 'Liite 1.pdf')

    await expect(
      page.getByText(
        "The document couldn't be read right now. Fill in the details yourself.",
      ),
    ).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'Read with AI', exact: true }),
    ).toBeVisible()
    await expect(nameField(page)).toHaveValue('Liite 1')
    await page
      .getByRole('button', { name: 'Save document', exact: true })
      .click()
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)
    await expect(chargeCard(page).getByText('Suggested changes')).toHaveCount(0)
  })

  test('Nothing to fill in was found', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'other')
    await openPaperForm(page, id)

    await choosePaper(page, 'Valtakirja.pdf')

    await expect(
      page.getByText(/No name, date or category was found in the document/),
    ).toBeVisible({ timeout: 15_000 })
    await expect(nameField(page)).toHaveValue('Valtakirja')
    await expect(marks(page)).toHaveCount(0)
    await page
      .getByRole('button', { name: 'Save document', exact: true })
      .click()
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)
    // The reading is stored all the same: the card shows it.
    await expect(
      page.getByRole('region', { name: 'Read by AI', exact: true }),
    ).toBeVisible({ timeout: 15_000 })
  })
})

test.describe('The charge invoice card', () => {
  test('A paper not read yet', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addUnreadChargeInvoice(page, id)
    await chargeReadingAs(page, 'slow')

    await expect(
      page.getByRole('region', { name: 'AI reading', exact: true }),
    ).toBeVisible()
    await chargeCard(page)
      .getByRole('button', { name: 'Read with AI', exact: true })
      .click()

    await expect(page.getByText('Reading the document…')).toBeVisible()
    await expect(
      page.getByRole('region', { name: 'AI reading', exact: true }),
    ).toBeVisible()
    await expectCardRead(page)
    await expect(
      page.getByRole('region', { name: 'Read by AI', exact: true }),
    ).toBeVisible()
  })
})
