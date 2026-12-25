import { expect, test } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import {
  addChargeInvoice,
  addUnreadChargeInvoice,
  chargeCard,
  chargeInvoiceFlat,
  chargeReadingAs,
  expectCardRead,
  readingSwitch,
} from './support/charge-invoices'
import { addDocument, pdfFile } from './support/documents'
import { accepted, grantRecording } from './support/sharing'
import { waitForHydration } from './support/sign-in'
import { openAmounts } from './support/amounts'
import { openUsageCharges } from './support/usage-charges'

// The browser's language is English, so the app is in English. The capture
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
    await card.getByRole('button', { name: 'Read the charges' }).click()

    await expectCardRead(page)
    await expect(card.getByText(MAINTENANCE)).toBeVisible()
    await expect(
      card.getByRole('button', { name: 'Read the charges' }),
    ).toHaveCount(0)
  })

  test('A document is read once', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await addChargeInvoice(page, id)
    await expectCardRead(page)

    await page.reload()
    await waitForHydration(page)

    await expect(chargeCard(page).getByText(MAINTENANCE)).toBeVisible()
    await expect(
      chargeCard(page).getByRole('button', { name: 'Read the charges' }),
    ).toHaveCount(0)
  })

  test('A minutes document has no card', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await addDocument(page, id, {
      file: pdfFile('poytakirja.pdf'),
      kind: 'Minutes',
      name: 'Yhtiökokous 2026',
    })

    await expect(page.getByText('Yhtiökokous 2026').first()).toBeVisible()
    await expect(chargeCard(page)).toHaveCount(0)
  })

  test('A free user sees the Plus line', async ({ page }) => {
    const id = await chargeInvoiceFlat(page, { plus: false })

    // Without Plus the form has no switch, so the document is added as it is.
    await addChargeInvoice(page, id)

    await expect(
      chargeCard(page).getByText(/Kotivalo Plus reads the charges/),
    ).toBeVisible()
    await expect(
      chargeCard(page).getByRole('button', { name: 'Read the charges' }),
    ).toHaveCount(0)
  })

  test('The provider fails on a charge invoice', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'fail')

    await addChargeInvoice(page, id)

    const card = chargeCard(page)
    await expect(
      card.getByText(/The charges couldn't be read right now/),
    ).toBeVisible({ timeout: 15_000 })
    await expect(
      card.getByRole('button', { name: 'Read the charges' }),
    ).toBeVisible()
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

    await expect(
      chargeCard(jussi).getByRole('button', { name: 'Read the charges' }),
    ).toBeVisible()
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

test.describe('Choosing whether charge invoices are read', () => {
  test('The switch is on the add form for a charge invoice', async ({
    page,
  }) => {
    const id = await chargeInvoiceFlat(page)
    await page.goto(`/properties/${id}/documents/new`)
    await waitForHydration(page)
    await expect(readingSwitch(page)).toHaveCount(0)

    await page
      .getByRole('button', { name: 'Charge notice or invoice', exact: true })
      .click()

    await expect(readingSwitch(page)).toBeChecked()
    await page.getByRole('button', { name: 'Other', exact: true }).click()
    await expect(readingSwitch(page)).toHaveCount(0)
  })

  test('Turning reading off on the add form', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)

    await addChargeInvoice(page, id, { read: false })

    const card = chargeCard(page)
    await expect(card.getByText(/Reading charges is off/)).toBeVisible()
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
      .getByRole('button', { name: 'Charge notice or invoice', exact: true })
      .click()

    await page.getByRole('button', { name: 'How the receipt is read' }).click()

    const dialog = page.getByRole('dialog', { name: 'How the receipt is read' })
    await expect(dialog).toContainText(
      "A charge invoice is read to suggest changes to the flat's charges",
    )
    await expect(dialog).toContainText(
      'The choice covers receipts and charge invoices',
    )
  })
})

test.describe('The charge invoice card', () => {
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
    await expect(
      card.getByText(/undone on the Charges or Usage charges page/),
    ).toBeVisible()
  })

  test('A notice points to the invoice', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'charge_notice')

    await addChargeInvoice(page, id, { name: 'Yhtiökokoustiedote 2026' })

    await expect(
      chargeCard(page).getByText(/Charges aren't suggested from a notice/),
    ).toBeVisible({ timeout: 15_000 })
    await expect(chargeCard(page).getByText('Suggested changes')).toHaveCount(0)
  })

  test('A document without charges', async ({ page }) => {
    const id = await chargeInvoiceFlat(page)
    await chargeReadingAs(page, 'other')

    await addChargeInvoice(page, id, { name: 'Kuntotarkastus 2026' })

    await expect(
      chargeCard(page).getByText(
        "The document doesn't give the flat's charges.",
      ),
    ).toBeVisible({ timeout: 15_000 })
  })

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
    await expect(
      page.getByText(/From 01\/01\/2027: €228\.00\/month/).first(),
    ).toBeVisible()
    await openUsageCharges(page, id)
    await expect(page.getByText('Tietoliikenne').first()).toBeVisible()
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
})
