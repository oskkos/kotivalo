// Aloitus: signing in with a code, the name, the account page.
import { expect, test } from '@playwright/test'
import {
  codeFor,
  giveName,
  inbox,
  signIn,
  useOwnClientIp,
  waitForHydration,
} from '../../../e2e/support/sign-in'
import { newAddress } from './demo'
import { shot } from './shot'
import { ui, signedOut } from './ui'

// A new user: no saved session.
test.describe('A new user', () => {
  test.use({ storageState: signedOut })

  test('Signing in for the first time', async ({ page }) => {
    const email = newAddress('uusi.kayttaja')
    await useOwnClientIp(page)
    await page.goto('/')
    await waitForHydration(page)
    await shot(page, 'front-page')
    await page.getByRole('link', { name: ui('front_page_sign_in') }).click()
    await page.waitForURL(/\/sign-in$/)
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

  test('The page of what is new', async ({ page }) => {
    await page.goto('/account/whats-new')
    await waitForHydration(page)
    await expect(page.getByRole('article').first()).toBeVisible()
    await shot(page, 'whats-new')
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

// An account of its own, so that the demo accounts keep their addresses: the
// script goes as far as the new address and changes nothing.
test.describe('Changing the email address', () => {
  test.use({ storageState: signedOut })

  test('The steps up to the new address', async ({ page }) => {
    const email = newAddress('osoite.vaihtaja')
    await useOwnClientIp(page)
    await signIn(page, email, 'Annika')
    await page.goto('/account/email')
    await waitForHydration(page)
    await shot(page, 'account-email')

    const earlier = (await inbox(page.request, email)).length
    await page
      .getByRole('button', { name: ui('account_email_send_current') })
      .click()
    await page
      .getByLabel(ui('account_email_current_code_label'))
      .fill(await codeFor(page.request, email, earlier + 1))
    await page
      .getByRole('button', { name: ui('account_email_continue') })
      .click()
    await expect(
      page.getByLabel(ui('account_email_address_label')),
    ).toBeVisible()
    await page
      .getByLabel(ui('account_email_address_label'))
      .fill(newAddress('uusi.osoite'))
    await shot(page, 'account-email-address')
  })
})
