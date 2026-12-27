// Reading a charge invoice from Playwright (openspec: charge-invoice-reading).
// The capture provider answers with fixed readings, and the request header
// `x-test-reading` picks which; it is honoured only by the capture. The app is
// in English (the browser's language).
import { expect, type Locator, type Page } from '@playwright/test'
import {
  addFinancingCharge,
  openAmounts,
  setAmount,
  setTreatment,
} from './amounts'
import { addDocument, pdfFile } from './documents'
import { addFlat, flatId } from './flats'
import { setPlus } from './plus'
import { signIn, uniqueEmail, waitForHydration } from './sign-in'
import { addTenant, aino } from './tenancies'
import { addUsageCharge } from './usage-charges'

/** What the capture answers for a charge invoice (`CHARGE_INVOICE_ANSWERS`). */
export type ChargeReading =
  | 'charge_invoice'
  | 'charge_invoice_two_periods'
  | 'charge_invoice_unbalanced'
  | 'charge_invoice_two_financing'
  | 'charge_invoice_no_start'
  | 'charge_notice'
  | 'charge_notice_proposed'
  | 'charge_notice_capitalised'
  | 'financial_statement'
  | 'minutes'
  | 'notice_dates'
  | 'notice_no_date'
  | 'long_paper'
  | 'other'
  | 'fail'
  | 'slow'

/** Makes every request of the page ask for the reading. */
export async function chargeReadingAs(page: Page, reading: ChargeReading) {
  await page.setExtraHTTPHeaders({ 'x-test-reading': reading })
}

/** The flat the capture's invoice is about: its company and unit. */
export const esimerkkikatu = {
  streetAddress: 'Esimerkkikatu 5 A 6',
  postcode: '33100',
  city: 'Tampere',
  rooms: '2 rooms',
  floorArea: '48,5',
  housingCompanyName: 'As Oy Esimerkkikatu',
  apartmentNumber: 'A 6',
  ownedSince: '12/06/2022',
}

/**
 * Signs in as a new owner named Annika (with Kotivalo Plus unless `plus` is
 * false) and adds the flat with the charges the capture's invoice changes: the
 * maintenance charge `214,00`, the financing charge `Putkiremontti` `86,00` and
 * the water charge `20,00` per occupant and a tenant with two occupants, all
 * from 1 January 2026. Returns its id.
 */
export async function chargeInvoiceFlat(
  page: Page,
  {
    plus = true,
    financing = 'Putkiremontti',
  }: { plus?: boolean; financing?: string } = {},
): Promise<string> {
  const email = uniqueEmail('omistaja')
  await signIn(page, email, 'Annika')
  if (plus) {
    await setPlus(page.request, email)
  }
  await addFlat(page, esimerkkikatu)
  const id = await flatId(page, esimerkkikatu.streetAddress)
  await openAmounts(page, id)
  await setAmount(page, 'Maintenance charge', '214,00', '01/01/2026')
  await addFinancingCharge(page, financing, '86,00', '01/01/2026')
  await addUsageCharge(page, id, {
    kind: 'Water charge',
    basis: 'Per occupant',
    amount: '20,00',
    from: '01/01/2026',
  })
  // The invoice's water line is for two occupants: a line for another number
  // is mentioned only.
  await addTenant(page, id, { ...aino, start: '01/01/2026', occupants: '2' })
  return id
}

/**
 * Adds a charge invoice through the add form and lands on its details page.
 * With `read` false the switch is turned off first, so it is not read.
 */
export async function addChargeInvoice(
  page: Page,
  flatId: string,
  {
    name = 'Vastikkeet 2027',
    read = true,
    category = 'Charge notice or invoice',
  }: {
    name?: string
    read?: boolean
    /** The category's button; none when `undefined` is given as null. */
    category?: string | null
  } = {},
): Promise<string> {
  if (read) {
    return addDocument(page, flatId, {
      file: pdfFile('vastikelasku_2027.pdf'),
      kind: 'Housing company paper',
      category: category ?? undefined,
      name,
    })
  }
  await page.goto(`/properties/${flatId}/documents/new`)
  await waitForHydration(page)
  await page
    .getByRole('button', { name: 'Housing company paper', exact: true })
    .click()
  // The switch is turned off before the file is chosen, so it isn't read.
  await readingSwitch(page).click()
  await page
    .getByLabel('Take a photo or choose a file')
    .setInputFiles(pdfFile('vastikelasku_2027.pdf'))
  if (category !== null) {
    await page.getByRole('button', { name: category, exact: true }).click()
  }
  await page.getByRole('textbox', { name: 'Name' }).fill(name)
  await page.getByRole('button', { name: 'Save document', exact: true }).click()
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)
  return /documents\/([0-9a-f-]{36})$/.exec(page.url())?.[1] ?? ''
}

/**
 * Adds a charge invoice whose reading fails, so the document has no reading
 * and the card has *Read with AI*; the page then asks for the default
 * answer again.
 */
export async function addUnreadChargeInvoice(
  page: Page,
  flatId: string,
  name = 'Vastikkeet 2027',
): Promise<string> {
  await chargeReadingAs(page, 'fail')
  const id = await addChargeInvoice(page, flatId, { name })
  await expect(
    chargeCard(page).getByRole('button', { name: 'Read with AI' }),
  ).toBeVisible({ timeout: 15_000 })
  await chargeReadingAs(page, 'charge_invoice')
  return id
}

/** The add form's and the card's switch. */
export const readingSwitch = (page: Page): Locator =>
  page.getByRole('switch', { name: 'Read with AI' })

/**
 * The card on a charge invoice's details page: titled *AI reading* until the
 * document has a reading, then *Read by AI*.
 */
export const chargeCard = (page: Page): Locator =>
  page.getByRole('region', { name: /^(Read by AI|AI reading)$/ })

/** The card's part *Summary*: the points of a paper, each with its status. */
export const summaryPart = (page: Page): Locator =>
  chargeCard(page).getByRole('region', { name: 'Summary', exact: true })

/** The card's part *Dates*: the days a paper names, in order. */
export const datesPart = (page: Page): Locator =>
  chargeCard(page).getByRole('region', { name: 'Dates', exact: true })

/**
 * Adds a paper the capture reads as `reading` (one with a summary, `minutes`
 * or `notice_dates`) and waits for the card's part *Summary* or *Dates*.
 * Returns the document's id.
 */
export async function addPaperWithSummary(
  page: Page,
  flatId: string,
  reading: 'minutes' | 'notice_dates',
): Promise<string> {
  await chargeReadingAs(page, reading)
  const id = await addChargeInvoice(page, flatId, {
    name: 'Yhtiökokouksen pöytäkirja',
    category: null,
  })
  await expect(
    reading === 'minutes' ? summaryPart(page) : datesPart(page),
  ).toBeVisible({ timeout: 15_000 })
  return id
}

/** Opens *Correct the summary* from the card and waits for the page. */
export async function openSummaryCorrections(page: Page) {
  await chargeCard(page)
    .getByRole('button', { name: 'Correct the summary' })
    .click()
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}\/summary$/)
  await waitForHydration(page)
}

/** A row of the correction page: `Point 1`, `Date 2`. */
export const summaryRow = (page: Page, name: string): Locator =>
  page.getByRole('region', { name, exact: true })

/** Saves the correction page and waits for the document's page. */
export async function saveSummaryCorrections(page: Page) {
  await page.getByRole('button', { name: 'Save the summary' }).click()
  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]{36}$/)
}

/** The card once it shows a reading: the changes are listed. */
export async function expectCardRead(page: Page) {
  await expect(chargeCard(page).getByText('Suggested changes')).toBeVisible({
    timeout: 15_000,
  })
}

/** The card's part about the financing charge treatment. */
export const treatmentPart = (page: Page): Locator =>
  chargeCard(page).getByRole('region', {
    name: 'Treatment of the financing charge',
  })

/**
 * Adds a charge notice the capture reads as `reading` (a `charge_notice…`
 * answer) and waits for its card. With `treatment`, the flat's treatment is
 * set first on the Charges page, as `setTreatment` does. Returns the
 * document's id.
 */
export async function addChargeNotice(
  page: Page,
  flatId: string,
  reading: ChargeReading = 'charge_notice',
  treatment?: { label: string; from: string },
): Promise<string> {
  if (treatment) {
    await openAmounts(page, flatId)
    await setTreatment(page, treatment.label, treatment.from)
  }
  await chargeReadingAs(page, reading)
  const id = await addChargeInvoice(page, flatId, {
    name: 'Yhtiökokoustiedote 2026',
  })
  await expect(
    chargeCard(page).getByText(/Charges aren't suggested from a charge notice/),
  ).toBeVisible({ timeout: 15_000 })
  return id
}
