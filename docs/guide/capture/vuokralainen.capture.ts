// Vuokralainen: the Tenancy page, the new tenant form, changing the rent and
// the occupants, and adding a fee. Nothing is saved.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu, satamakatu } from './demo'
import { demoFlatId } from './fi'
import { ANNIKA } from './paths'
import { shot } from './shot'

test.use({ storageState: ANNIKA })

test('The Tenancy page and its forms', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  await page.goto(`/properties/${id}/tenancy`)
  await waitForHydration(page)
  await shot(page, 'tenancy-page', { fullPage: true })

  await page
    .getByRole('region', { name: 'Vuokra', exact: true })
    .getByRole('link', { name: 'Muuta' })
    .click()
  await waitForHydration(page)
  await shot(page, 'rent-change-form', { fullPage: true })

  await page.goto(`/properties/${id}/tenancy`)
  await waitForHydration(page)
  await page.getByRole('button', { name: 'Muuta asukasmäärää' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await shot(page, 'occupants-dialog')

  await page.goto(`/properties/${id}/tenancy`)
  await waitForHydration(page)
  await page.getByRole('link', { name: 'Lisää maksu' }).click()
  await waitForHydration(page)
  await page.getByRole('button', { name: 'Sauna', exact: true }).click()
  await shot(page, 'fee-form', { fullPage: true })
})

test('The new tenant form', async ({ page }) => {
  const id = await demoFlatId(page, satamakatu.streetAddress)
  await page.goto(`/properties/${id}/tenancy/new`)
  await waitForHydration(page)
  await page.getByRole('textbox', { name: 'Nimi' }).fill('Laura Esimerkki')
  await page.getByRole('textbox', { name: 'Puhelin' }).fill('040 555 0101')
  await shot(page, 'tenant-form', { fullPage: true })
})
