// Aloitus: signing in with a code, the name, the account page.
import { expect, test } from '@playwright/test'
import {
  codeFor,
  giveName,
  useOwnClientIp,
  waitForHydration,
} from '../../../e2e/support/sign-in'
import { newAddress } from './demo'
import { shot } from './shot'
import { ui } from './ui'

// A new user: no saved session.
test.describe('A new user', () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test('Signing in for the first time', async ({ page }) => {
    const email = newAddress('uusi.kayttaja')
    await useOwnClientIp(page)
    await page.goto('/sign-in')
    await waitForHydration(page)
    await shot(page, 'sign-in-email')

    await page
      .getByRole('textbox', { name: ui('sign_in_email_label') })
      .fill(email)
    await page.getByRole('button', { name: ui('sign_in_send_code') }).click()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      ui('sign_in_code_title'),
    )
    await shot(page, 'sign-in-code')

    await page
      .getByLabel(ui('sign_in_code_label'))
      .fill(await codeFor(page.request, email))
    await page.waitForURL(/\/welcome/)
    await waitForHydration(page)
    await page
      .getByRole('textbox', { name: ui('welcome_name_label') })
      .fill('Annika')
    await shot(page, 'welcome-name')

    await giveName(page, 'Annika')
    await page.waitForURL('/')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await shot(page, 'flats-empty')
  })
})

test.describe('The account page', () => {
  test('The account page and its sections', async ({ page }) => {
    await page.goto('/account')
    await waitForHydration(page)
    await shot(page, 'account')
    await page
      .getByRole('heading', { name: ui('data_export_title') })
      .scrollIntoViewIfNeeded()
    await shot(page, 'account-data')

    await page.getByRole('button', { name: ui('account_change_name') }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await shot(page, 'account-change-name')
  })

  // Never requests a code or deletes: the demo accounts stay.
  test('The page for deleting the account', async ({ page }) => {
    await page.goto('/account/delete')
    await waitForHydration(page)
    await expect(
      page.getByRole('button', { name: ui('account_delete_send_code') }),
    ).toBeVisible()
    await shot(page, 'account-delete')
  })
})
