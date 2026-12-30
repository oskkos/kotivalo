// Vuokrankorotus: the demo tenancy's rent increase card, its terms form, a
// point figure of the lease's own, and the suggestion in _Muuta vuokraa_.
// Nothing is saved.
import { expect, test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { koivukatu } from './demo'
import { demoFlatId, ui } from './ui'
import { shot } from './shot'

test('The rent increase terms and the suggested rent', async ({ page }) => {
  const id = await demoFlatId(page, koivukatu.streetAddress)
  await page.goto(`/properties/${id}/tenancy`)
  await waitForHydration(page)
  const card = page.getByRole('region', {
    name: ui('rent_increase_title'),
    exact: true,
  })
  await card.scrollIntoViewIfNeeded()
  await shot(page, 'rent-increase-card')

  await card.getByRole('link').click()
  await waitForHydration(page)
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: ui('rent_increase_form_title'),
    }),
  ).toBeVisible()
  await shot(page, 'rent-increase-terms-form', { fullPage: true })

  const figure = page.getByRole('textbox', {
    name: ui('rent_increase_point_figure'),
  })
  // Not the reference month's official figure.
  await figure.fill('2278')
  await shot(page, 'rent-increase-figure-differs')

  await page.goto(`/properties/${id}/tenancy`)
  await waitForHydration(page)
  await page
    .getByRole('region', { name: ui('tenancy_rent'), exact: true })
    .getByRole('link', { name: ui('amounts_change') })
    .click()
  await waitForHydration(page)
  await expect(page.getByRole('radio').first()).toBeChecked()
  await shot(page, 'rent-suggestion', { fullPage: true })
})
