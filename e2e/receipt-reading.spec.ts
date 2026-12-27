import { expect, test, type Locator } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import { chargeCard, chargeReadingAs } from './support/charge-invoices'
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
  readingSwitch,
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

    await expect(readingSwitch(page)).toBeChecked()
    await page.getByRole('button', { name: 'How the receipt is read' }).click()
    const dialog = page.getByRole('dialog', { name: 'How the receipt is read' })
    await expect(dialog).toContainText(
      'fills in the amount, date, category and description',
    )
    await expect(dialog).toContainText('Mistral AI in the EU or the EEA')
    await expect(dialog).toContainText('Up to 20 pages')
    await expect(
      dialog.getByRole('link', { name: 'Privacy notice' }),
    ).toHaveAttribute('href', '/privacy')
  })

  test('The reading is shown on the file and the fields', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await readingAs(page, 'slow')
    await openNewEntry(page, id)
    await amountField(page).fill('60.00')
    const glow = (field: Locator) =>
      field.evaluate(
        (input) =>
          getComputedStyle(
            input.parentElement?.querySelector('fieldset') ?? input,
          ).animationName,
      )

    await chooseReceipt(page, await jpegPhoto(page, 800, 600))

    await expect(receiptStatus(page)).toHaveText('Reading the receipt…')
    expect(await glow(amountField(page))).toBe('none')
    expect(await glow(dateField(page))).not.toBe('none')
    expect(await glow(noteField(page))).not.toBe('none')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    expect(await glow(dateField(page))).toBe('none')
    await expect(receiptStatus(page)).toHaveText(filled, { timeout: 10_000 })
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

test.describe('Choosing whether receipts are read', () => {
  test('Turning receipt reading off', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await openNewEntry(page, id)
    const stored = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        response.url().includes('/_serverFn/'),
    )
    await readingSwitch(page).click()
    await stored
    const calls: string[] = []
    page.on('request', (request) => {
      if (
        request.method() === 'POST' &&
        request.url().includes('/_serverFn/')
      ) {
        calls.push(request.url())
      }
    })

    await chooseReceipt(page, await jpegPhoto(page, 800, 600))

    await expect(
      page.getByRole('button', { name: 'Remove the receipt' }),
    ).toBeVisible()
    await expect(receiptStatus(page)).toBeEmpty()
    await expect(amountField(page)).toHaveValue('')
    expect(calls).toEqual([])
    await openNewEntry(page, id)
    await expect(readingSwitch(page)).not.toBeChecked()
  })

  test('Turning receipt reading on reads the chosen file', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await openNewEntry(page, id)
    await readingSwitch(page).click()
    await chooseReceipt(page, await jpegPhoto(page, 800, 600))
    await expect(
      page.getByRole('button', { name: 'Remove the receipt' }),
    ).toBeVisible()

    await readingSwitch(page).click()

    await expect(receiptStatus(page)).toHaveText(filled)
    await expectFilledFromReceipt(page)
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
    await expect(page.getByText('IMG_0001.jpg', { exact: true })).toBeVisible()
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
    await expect(page.getByText('IMG_0001.jpg', { exact: true })).toBeVisible()
  })

  test('The link brings the file along', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await readingAs(page, 'housing_charge')
    await openNewEntry(page, id)
    await chooseAndWait(page, await jpegPhoto(page, 800, 600))

    // The document form reads the file with the charge invoice's answers.
    await chargeReadingAs(page, 'charge_invoice')
    await page
      .getByRole('link', { name: "Add to the flat's documents" })
      .click()
    await waitForHydration(page)

    await expect(page.getByText('IMG_0001.jpg', { exact: true })).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue(
      'Vastikelasku 1/2027–12/2027',
      { timeout: 15_000 },
    )
    await expect(
      page.getByRole('textbox', { name: 'Document date' }),
    ).toHaveValue('01/12/2026')
    await page
      .getByRole('button', { name: 'Save document', exact: true })
      .click()
    await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)
    await expect(chargeCard(page).getByText('Suggested changes')).toBeVisible({
      timeout: 15_000,
    })
  })

  test('A reload loses the file the link brought', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await readingAs(page, 'housing_charge')
    await openNewEntry(page, id)
    await chooseAndWait(page, await jpegPhoto(page, 800, 600))
    await chargeReadingAs(page, 'charge_invoice')
    await page
      .getByRole('link', { name: "Add to the flat's documents" })
      .click()
    await waitForHydration(page)
    await expect(page.getByText('IMG_0001.jpg', { exact: true })).toBeVisible()

    // A reload loses the file: the form opens without one.
    await page.reload()
    await waitForHydration(page)
    await expect(page.getByText('IMG_0001.jpg', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('textbox', { name: 'Name' })).toHaveValue('')
  })

  test('The link opens a new document of the right kind', async ({ page }) => {
    const id = await ownerWithFlat(page, { plus: true })
    await readingAs(page, 'housing_charge')
    await openNewEntry(page, id)
    await chooseAndWait(page, await jpegPhoto(page, 800, 600))

    await chargeReadingAs(page, 'charge_invoice')
    await page
      .getByRole('link', { name: "Add to the flat's documents" })
      .click()

    await expect(page).toHaveURL(
      new RegExp(
        `/properties/${id}/documents/new\\?kind=housing_company&category=charges`,
      ),
    )
    await waitForHydration(page)
    for (const name of ['Housing company paper', 'Charge notice or invoice']) {
      await expect(
        page.getByRole('button', { name, exact: true }),
      ).toHaveAttribute('aria-pressed', 'true')
    }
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
    await expect(page.getByText('IMG_0001.jpg', { exact: true })).toBeVisible()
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
    // Fourteen scans and twelve readings, in both colour schemes.
    test.slow()
    const id = await ownerWithFlat(page, { plus: true })
    for (const colorScheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme })
      await openNewEntry(page, id)
      await checkAccessibility(page, testInfo, `card, ${colorScheme}`)
      await page
        .getByRole('button', { name: 'How the receipt is read' })
        .click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await checkAccessibility(page, testInfo, `information, ${colorScheme}`)
      await page
        .getByRole('button', { name: 'Close', exact: true })
        .last()
        .click()
      await expect(page.getByRole('dialog')).toBeHidden()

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
