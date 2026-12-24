import { expect, test } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import {
  amountField,
  CAPTURED_RECEIPT,
  chooseAndWait,
  chooseReceipt,
  dateField,
  expectFilledFromReceipt,
  largePdf,
  noteField,
  openNewEntry,
  readingAs,
  receiptStatus,
} from './support/receipts'
import { coOwned, ownerWithFlat } from './support/sharing'
import { waitForHydration } from './support/sign-in'
import { jpegPhoto, logEntry, pdfReceipt } from './support/transactions'

// The browser's language is English, so the app is in English. The capture
// provider answers (AI_PROVIDER `capture`); `readingAs` picks its answer.

const MARK = 'From the receipt'
const filled = 'The details were filled in from the receipt. Check them.'

test.describe('Reading a receipt into the entry form', () => {
  test('A photo fills in the entry', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await openNewEntry(page, id)

    await chooseAndWait(page, await jpegPhoto(page, 800, 600))

    await expectFilledFromReceipt(page)
    await expect(
      page.getByRole('button', { name: CAPTURED_RECEIPT.category }),
    ).toHaveAttribute('aria-pressed', 'true')
    for (const field of [amountField(page), dateField(page), noteField(page)]) {
      await expect(field).toHaveAccessibleDescription(MARK)
    }
    await expect(
      page.getByRole('group', { name: 'Category' }).getByText(MARK),
    ).toBeVisible()
    await expect(receiptStatus(page)).toHaveText(filled)
  })

  test('The card tells what reading does', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })

    await openNewEntry(page, id)

    await expect(
      page.getByText(
        'A photo fills in the amount, date and category. The receipt is read by Mistral AI in the EU.',
      ),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'Privacy notice' }),
    ).toHaveAttribute('href', '/privacy')
  })

  test('A field the user typed in is kept', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await readingAs(page, 'slow')
    await openNewEntry(page, id)
    await chooseReceipt(page, await jpegPhoto(page, 800, 600))
    await expect(receiptStatus(page)).toHaveText('Reading the receipt…')

    await amountField(page).fill('60.00')
    await expect(dateField(page)).toHaveValue(CAPTURED_RECEIPT.date, {
      timeout: 10_000,
    })

    await expect(amountField(page)).toHaveValue('60.00')
    await expect(amountField(page)).not.toHaveAccessibleDescription(MARK)
    await expect(noteField(page)).toHaveValue(CAPTURED_RECEIPT.note)
    await expect(
      page.getByRole('button', { name: CAPTURED_RECEIPT.category }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  test("A co-owner's flat covered by another's Plus is read", async ({
    page,
    browser,
  }) => {
    test.slow()
    // Jussi has no Plus of his own; Annika's covers the flat.
    const { id, jussi } = await coOwned(page, browser, { plus: true })

    await openNewEntry(jussi, id)
    await chooseAndWait(jussi, await jpegPhoto(jussi, 800, 600))

    await expectFilledFromReceipt(jussi)
  })

  test('An income is not read', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await openNewEntry(page, id)
    await page.getByRole('button', { name: 'Income', exact: true }).click()

    await chooseReceipt(page, await jpegPhoto(page, 800, 600))

    await expect(page.getByText('Mistral AI')).toHaveCount(0)
    await expect(amountField(page)).toHaveValue('')
    await expect(page.getByText('Reading the receipt…')).toHaveCount(0)
    await expect(page.getByText(filled)).toHaveCount(0)
  })

  test("Editing an entry doesn't read its new receipt", async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await logEntry(page, id, {
      category: 'Insurance',
      amount: '145,50',
      date: '12/11/2026',
      receipt: await jpegPhoto(page, 800, 600),
    })
    await page.getByRole('listitem').getByRole('link').click()
    await page.getByRole('link', { name: 'Edit' }).click()
    await waitForHydration(page)

    await chooseReceipt(page, await jpegPhoto(page, 600, 800))

    await expect(page.getByText('Mistral AI')).toHaveCount(0)
    await expect(amountField(page)).toHaveValue('145.50')
    await expect(dateField(page)).toHaveValue('12/11/2026')
    await expect(page.getByText('Reading the receipt…')).toHaveCount(0)
  })
})

test.describe('What a receipt reading fills in', () => {
  test('An invoice gives no date', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await readingAs(page, 'invoice')
    await openNewEntry(page, id)
    const today = await dateField(page).inputValue()

    await chooseAndWait(page, pdfReceipt())

    await expect(amountField(page)).toHaveValue('121.36')
    await expect(noteField(page)).toHaveValue(
      'Suihkuletkun vaihto · LV-Huolto J.Kork',
    )
    await expect(
      page.getByRole('button', { name: 'Annual repair' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(amountField(page)).toHaveAccessibleDescription(MARK)
    await expect(noteField(page)).toHaveAccessibleDescription(MARK)
    const category = page.getByRole('group', { name: 'Category' })
    await expect(category.getByText(MARK)).toBeVisible()
    await expect(dateField(page)).toHaveValue(today)
    await expect(dateField(page)).toHaveAccessibleDescription(
      "An invoice doesn't show when it was paid. The entry's date is the day it was paid.",
    )
  })

  test("A receipt without a category keeps the form's category", async ({
    page,
  }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await readingAs(page, 'no_category')
    await openNewEntry(page, id)

    await chooseAndWait(page, await jpegPhoto(page, 800, 600))

    await expect(amountField(page)).toHaveValue('64.15')
    await expect(
      page.getByRole('button', { name: 'Annual repair' }),
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(
      page.getByText("The category couldn't be told from the receipt."),
    ).toBeVisible()
    const category = page.getByRole('group', { name: 'Category' })
    await expect(category.getByText(MARK, { exact: true })).toHaveCount(0)
  })
})

test.describe('Receipt reading comes with Kotivalo Plus', () => {
  test('A free user sees the Plus line', async ({ page }) => {
    const id = await ownerWithFlat(page)
    await openNewEntry(page, id)

    await chooseReceipt(page, await jpegPhoto(page, 800, 600))

    await expect(
      page.getByText(
        'Kotivalo Plus fills in the amount, date and category from the receipt.',
      ),
    ).toBeVisible()
    await expect(page.getByText('IMG_0001.jpg')).toBeVisible()
    await expect(amountField(page)).toHaveValue('')
    await expect(page.getByText('Reading the receipt…')).toHaveCount(0)
  })
})

test.describe('A housing charge invoice on the entry form', () => {
  test('A housing charge invoice is pointed to the documents', async ({
    page,
  }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await readingAs(page, 'housing_charge')
    await openNewEntry(page, id)

    await chooseAndWait(page, await jpegPhoto(page, 800, 600))

    await expect(receiptStatus(page)).toContainText(
      "Housing charges are calculated from the flat's charge amounts and are not recorded as expenses.",
    )
    await expect(amountField(page)).toHaveValue('')
    await expect(page.getByText('IMG_0001.jpg')).toBeVisible()
  })

  test('The link opens a new document of the right kind', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await readingAs(page, 'housing_charge')
    await openNewEntry(page, id)
    await chooseAndWait(page, await jpegPhoto(page, 800, 600))

    await page
      .getByRole('link', { name: "Add to the flat's documents" })
      .click()

    await expect(page).toHaveURL(
      new RegExp(`/properties/${id}/documents/new\\?kind=charge_notice`),
    )
    await waitForHydration(page)
    await expect(
      page.getByRole('button', { name: 'Charge notice', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true')
  })
})

test.describe("When a receipt can't be read", () => {
  test('The provider fails', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await readingAs(page, 'fail')
    await openNewEntry(page, id)

    await chooseAndWait(page, await jpegPhoto(page, 800, 600))

    await expect(receiptStatus(page)).toHaveText(
      "The receipt couldn't be read right now. Fill in the details yourself.",
    )
    await expect(amountField(page)).toHaveValue('')
    // Saving works, with the photo as the receipt.
    await amountField(page).fill('64.15')
    await page.getByRole('button', { name: 'Save expense' }).click()
    await expect(
      page.getByRole('heading', { name: 'Entries', exact: true }),
    ).toBeVisible()
    await expect(
      page.getByRole('img', { name: 'Receipt attached' }),
    ).toBeVisible()
  })

  test("Today's readings are used up", async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await openNewEntry(page, id)
    const photo = await jpegPhoto(page, 400, 300)

    // 20 pages are read, one for each photo; the 21st is refused.
    for (let i = 0; i < 21; i += 1) {
      await chooseAndWait(page, photo)
    }

    await expect(receiptStatus(page)).toContainText(
      /Today's receipt readings are used up\. Receipts can be read again (today|tomorrow) at \d{1,2}\.\d{2}\. Fill in the details yourself\./,
    )
    await expect(page.getByText('IMG_0001.jpg')).toBeVisible()
  })

  test('A large PDF is attached without reading', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await openNewEntry(page, id)

    await chooseReceipt(page, largePdf(3 * 1024 * 1024))

    await expect(receiptStatus(page)).toHaveText(
      'The file is too large to be read. Fill in the details yourself.',
    )
    await amountField(page).fill('64.15')
    await page.getByRole('button', { name: 'Save expense' }).click()
    await expect(
      page.getByRole('heading', { name: 'Entries', exact: true }),
    ).toBeVisible()
    await page.getByRole('listitem').getByRole('link').click()
    await expect(
      page.getByRole('link', { name: 'Open the PDF receipt' }),
    ).toBeVisible()
  })

  test('Nothing was found', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await readingAs(page, 'empty')
    await openNewEntry(page, id)

    await chooseAndWait(page, await jpegPhoto(page, 800, 600))

    await expect(receiptStatus(page)).toHaveText(
      'No details were found on the receipt. Fill them in yourself.',
    )
  })
})

test.describe('Attaching a receipt', () => {
  test('The receipt card comes before the amount', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })

    await openNewEntry(page, id)

    const card = await page
      .getByRole('heading', { name: 'Receipt', exact: true })
      .boundingBox()
    const type = await page
      .getByRole('button', { name: 'Expense', exact: true })
      .boundingBox()
    const amount = await amountField(page).boundingBox()
    expect(card?.y).toBeGreaterThan(type?.y ?? Infinity)
    expect(card?.y).toBeLessThan(amount?.y ?? 0)
  })
})

test.describe('The receipt card', () => {
  test('The card is accessible in every state', async ({ page }, testInfo) => {
    // Twelve scans and as many readings, in both colour schemes.
    test.slow()
    const id = await ownerWithFlat(page, { plus: true })
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await openNewEntry(page, id)
      await checkAccessibility(page, testInfo, `card, ${colorScheme}`)

      await chooseAndWait(page, await jpegPhoto(page, 800, 600))
      await expect(receiptStatus(page)).toHaveText(filled)
      await checkAccessibility(page, testInfo, `filled, ${colorScheme}`)

      for (const reading of [
        'housing_charge',
        'fail',
        'empty',
        'invoice',
      ] as const) {
        await readingAs(page, reading)
        await chooseAndWait(page, await jpegPhoto(page, 800, 600))
        await expect(receiptStatus(page)).not.toHaveText('Reading the receipt…')
        await checkAccessibility(page, testInfo, `${reading}, ${colorScheme}`)
      }
      await readingAs(page, 'receipt')
    }
  })
})
