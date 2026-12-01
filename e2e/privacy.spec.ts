import { expect, test } from '@playwright/test'
import { checkAccessibility } from './support/axe'

test.use({ locale: 'fi-FI' })

test.describe('The privacy notice', () => {
  test('Reading the privacy notice without signing in', async ({
    page,
  }, testInfo) => {
    await page.goto('/privacy')

    await expect(
      page.getByRole('heading', { level: 1, name: 'Tietosuojaseloste' }),
    ).toBeVisible()
    await expect(page.getByText('Oskari Kosonen').first()).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'tuki@kotivalo.app' }).first(),
    ).toBeVisible()
    await expect(page.getByText('Cloudflare, Inc.')).toBeVisible()
    await expect(page.getByText('Resend, Inc.')).toBeVisible()
    await expect(page).toHaveURL(/\/privacy$/)
    await checkAccessibility(page, testInfo, 'privacy notice')
  })

  test('The privacy notice in Swedish', async ({ page, context, baseURL }) => {
    await context.addCookies([
      { name: 'kotivalo_locale', value: 'sv', url: baseURL ?? '' },
    ])
    await page.goto('/privacy')

    await expect(
      page.getByRole('heading', { level: 1, name: 'Dataskyddsbeskrivning' }),
    ).toBeVisible()
    await expect(
      page.getByRole('link', { name: 'support@kotivalo.app' }).first(),
    ).toBeVisible()
  })
})

test.describe('The terms of use', () => {
  test('Reading the terms without signing in', async ({ page }, testInfo) => {
    await page.goto('/terms')

    await expect(
      page.getByRole('heading', { level: 1, name: 'Käyttöehdot' }),
    ).toBeVisible()
    await expect(
      page.getByText(/^Versio 1, voimassa \d+\.\d+\.\d+ alkaen$/),
    ).toBeVisible()
    await expect(
      page.getByRole('heading', {
        name: 'Muiden henkilöiden tiedot (henkilötietojen käsittely)',
      }),
    ).toBeVisible()
    await expect(page).toHaveURL(/\/terms$/)
    await checkAccessibility(page, testInfo, 'terms of use')
  })

  test('The terms in English', async ({ page, context, baseURL }) => {
    await context.addCookies([
      { name: 'kotivalo_locale', value: 'en', url: baseURL ?? '' },
    ])
    await page.goto('/terms')

    await expect(
      page.getByRole('heading', { level: 1, name: 'Terms of use' }),
    ).toBeVisible()
  })
})
