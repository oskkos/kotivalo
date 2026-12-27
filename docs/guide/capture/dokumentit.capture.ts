// Dokumentit: the documents page, the add form and a document's details.
// The form is filled in but not saved.
import { expect, test } from '@playwright/test'
import { pdfFile } from '../../../e2e/support/documents'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu } from './demo'
import { LAST_YEAR } from './demo'
import { action, addFlat, demoFlatId, typedDate, ui } from './ui'
import { shot } from './shot'

test('The documents, the form and a document', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  await page.goto(`/properties/${id}/documents`)
  await waitForHydration(page)
  await shot(page, 'documents-page', { fullPage: true })

  await page.goto(`/properties/${id}/documents/new`)
  await waitForHydration(page)
  await page
    .getByRole('button', {
      name: ui('documents_kind_housing_company'),
      exact: true,
    })
    .click()
  await page
    .getByLabel(ui('documents_attach'))
    .setInputFiles(pdfFile('tilinpaatos-2025.pdf'))
  await page
    .getByRole('button', {
      name: ui('documents_category_financial_statement'),
      exact: true,
    })
    .click()
  await shot(page, 'document-form', { fullPage: true })

  await page.goto(`/properties/${id}/documents`)
  await waitForHydration(page)
  await page.getByRole('link', { name: /Vuokrasopimus Aino Koski/ }).click()
  await waitForHydration(page)
  await shot(page, 'document-details', { fullPage: true })
})

test('A charge invoice and its reading', async ({ page }) => {
  // A flat of its own, so the demo flats stay as other pages show them. The
  // capture provider answers with a fixed charge invoice (`x-test-reading`).
  const id = await addFlat(page, {
    streetAddress: 'Vastiketie 4 B 7',
    postcode: '33100',
    city: 'Tampere',
    rooms: 2,
    floorArea: '48,5',
    ownedSince: typedDate(LAST_YEAR, 1, 1),
  })
  await page.goto(`/properties/${id}/amounts`)
  await waitForHydration(page)
  await page
    .getByRole('button', {
      name: action('amounts_set', 'amounts_maintenance_charge'),
      exact: true,
    })
    .click()
  await waitForHydration(page)
  await page
    .getByRole('textbox', { name: ui('amounts_form_amount') })
    .fill('214')
  await page
    .getByRole('textbox', { name: ui('amounts_form_from') })
    .fill(typedDate(LAST_YEAR, 1, 1))
  await page
    .getByRole('button', { name: ui('amounts_form_save_first') })
    .click()
  await expect(
    page.getByRole('heading', { name: ui('amounts_title'), exact: true }),
  ).toBeVisible()

  await page.setExtraHTTPHeaders({ 'x-test-reading': 'charge_invoice' })
  await page.goto(`/properties/${id}/documents/new`)
  await waitForHydration(page)
  await page
    .getByRole('button', {
      name: ui('documents_kind_housing_company'),
      exact: true,
    })
    .click()
  await page
    .getByLabel(ui('documents_attach'))
    .setInputFiles(pdfFile('vastikelasku.pdf'))
  await page.getByRole('button', { name: ui('documents_save') }).click()
  await expect(page.getByText(ui('charge_invoice_title'))).toBeVisible()
  await expect(
    page.getByRole('button', { name: ui('charge_invoice_accept') }),
  ).toBeVisible()
  await shot(page, 'charge-invoice-card', { fullPage: true })
})

test('A charge notice and its treatment', async ({ page }) => {
  // A flat of its own, as above. The capture provider answers with a notice
  // that states a decided treatment; the flat has none, so the card offers it.
  const id = await addFlat(page, {
    streetAddress: 'Vastiketie 6 C 9',
    postcode: '33100',
    city: 'Tampere',
    rooms: 2,
    floorArea: '48,5',
    ownedSince: typedDate(LAST_YEAR, 1, 1),
  })
  await page.setExtraHTTPHeaders({ 'x-test-reading': 'charge_notice' })
  await page.goto(`/properties/${id}/documents/new`)
  await waitForHydration(page)
  await page
    .getByRole('button', {
      name: ui('documents_kind_housing_company'),
      exact: true,
    })
    .click()
  await page
    .getByLabel(ui('documents_attach'))
    .setInputFiles(pdfFile('yhtiokokoustiedote.pdf'))
  await page.getByRole('button', { name: ui('documents_save') }).click()
  await expect(page.getByText(ui('charge_invoice_title'))).toBeVisible()
  await expect(
    page.getByRole('link', { name: ui('charge_invoice_treatment_set') }),
  ).toBeVisible()
  await shot(page, 'charge-notice-treatment', { fullPage: true })

  // The notice's summary is on the same card; its correction page is opened
  // and closed again without saving.
  await expect(
    page.getByRole('region', { name: ui('paper_summary_title'), exact: true }),
  ).toBeVisible()
  await shot(page, 'paper-summary', { fullPage: true })
  await page.getByRole('button', { name: ui('paper_summary_fix') }).click()
  await page.waitForURL(/\/summary/)
  // A fresh page: after a document with a PDF frame that a phone doesn't show
  // leaves the page, Playwright never sees the network idle, which shot()
  // waits for.
  await page.reload()
  await waitForHydration(page)
  await expect(
    page.getByRole('button', { name: ui('paper_summary_fix_save') }),
  ).toBeVisible()
  await shot(page, 'paper-summary-fix', { fullPage: true })
})
