// Dokumentit: the documents page, the add form and a document's details.
// The form is filled in but not saved.
import { test } from '@playwright/test'
import { pdfFile } from '../../../e2e/support/documents'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu } from './demo'
import { demoFlatId, ui } from './ui'
import { ANNIKA } from './paths'
import { shot } from './shot'

test.use({ storageState: ANNIKA })

test('The documents, the form and a document', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  await page.goto(`/properties/${id}/documents`)
  await waitForHydration(page)
  await shot(page, 'documents-page', { fullPage: true })

  await page.goto(`/properties/${id}/documents/new`)
  await waitForHydration(page)
  await page
    .getByLabel(ui('documents_attach'))
    .setInputFiles(pdfFile('tilinpaatos-2025.pdf'))
  await page
    .getByRole('button', {
      name: ui('documents_kind_financial_statement'),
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
