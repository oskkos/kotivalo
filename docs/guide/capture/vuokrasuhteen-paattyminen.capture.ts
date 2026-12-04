// Vuokrasuhteen päättyminen: the end form and the correction form. Nothing
// is saved.
import { test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu } from './demo'
import { currentTenancyId, demoFlatId, ui } from './ui'
import { ANNIKA } from './paths'
import { shot } from './shot'

test.use({ storageState: ANNIKA })

test('Ending and correcting a tenancy', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  const tenancy = await currentTenancyId(page, id)
  await page.goto(`/properties/${id}/tenancy/${tenancy}/end`)
  await waitForHydration(page)
  await page
    .getByRole('button', { name: ui('tenancy_end_by_tenant'), exact: true })
    .click()
  await shot(page, 'end-form', { fullPage: true })

  await page.goto(`/properties/${id}/tenancy/${tenancy}/edit`)
  await waitForHydration(page)
  await shot(page, 'tenancy-edit', { fullPage: true })
})
