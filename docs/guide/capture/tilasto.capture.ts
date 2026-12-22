// Tilasto: Annika's demo data (she has Plus) for the figures, the yearly
// view, one flat and a chart's table; a free account of its own for the
// introduction.
import { expect, test, type Page } from '@playwright/test'
import {
  signIn,
  uniqueEmail,
  waitForHydration,
} from '../../../e2e/support/sign-in'
import { shot } from './shot'
import { fillInFlat, language, typedDate, ui } from './ui'

const LANGUAGE_NAMES = {
  fi: 'language_fi',
  sv: 'language_sv',
  en: 'language_en',
} as const

async function openStatistics(page: Page, query = '') {
  await page.goto(`/statistics${query}`)
  await expect(
    page.getByRole('heading', { level: 1, name: ui('statistics_title') }),
  ).toBeVisible()
  await waitForHydration(page)
}

test('The statistics of the demo flats', async ({ page }) => {
  await openStatistics(page)
  await expect(page.getByRole('img', { name: /^[^,]+,/ }).first()).toBeVisible()
  await shot(page, 'statistics', { fullPage: true })

  const breakdown = page.getByRole('region', {
    name: ui('statistics_breakdown_title'),
    exact: true,
  })
  await expect(breakdown.getByRole('listitem').first()).toBeVisible()
  await breakdown.evaluate((section) => {
    section.scrollIntoView({ block: 'start' })
  })
  await shot(page, 'statistics-breakdown')

  await page
    .getByRole('button', { name: ui('statistics_table_show') })
    .first()
    .click()
  await expect(page.getByRole('table').first()).toBeVisible()
  await shot(page, 'statistics-table')

  await openStatistics(page, '?view=year')
  await shot(page, 'statistics-year', { fullPage: true })

  await openStatistics(page)
  await page
    .getByRole('button', {
      name: new RegExp(`^${ui('statistics_flat_label')}`),
    })
    .click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await shot(page, 'statistics-flat-sheet')
  await page.getByRole('dialog').getByRole('radio').nth(1).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await shot(page, 'statistics-flat', { fullPage: true })
})

test.describe('Without Plus', () => {
  // A fresh account, not Annika's demo state.
  test.use({ storageState: { cookies: [], origins: [] } })

  test('The introduction', async ({ page }) => {
    test.setTimeout(120_000)
    await signIn(page, uniqueEmail('tilasto'), 'Annika Kotivalo')
    await page.goto('/account')
    await waitForHydration(page)
    await page
      .getByRole('group', { name: /^(Language|Kieli|Språk)$/ })
      .getByRole('button', { name: ui(LANGUAGE_NAMES[language()]) })
      .click()
    await expect(
      page.getByRole('heading', { level: 1, name: ui('account_title') }),
    ).toBeVisible()
    await page.goto('/properties/new')
    await fillInFlat(page, {
      streetAddress: 'Koivupolku 7 A 4',
      postcode: '33100',
      city: 'Tampere',
      rooms: 1,
      floorArea: '31',
      ownedSince: typedDate(2024, 1, 1),
    })
    await page.getByRole('button', { name: ui('property_save') }).click()
    await expect(page).toHaveURL(/\/properties\/(?!new$)[^/]+$/)
    await page.goto('/')
    await openStatistics(page)
    await expect(
      page.getByRole('heading', { name: ui('statistics_intro_title') }),
    ).toBeVisible()
    await shot(page, 'statistics-intro')
  })
})
