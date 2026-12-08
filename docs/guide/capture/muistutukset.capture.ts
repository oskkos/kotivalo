// Muistutukset sähköpostiin: the account page's Ilmoitukset section.
import { test } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { shot } from './shot'
import { ui } from './ui'

test('The reminder switch on the account page', async ({ page }) => {
  await page.goto('/account')
  await waitForHydration(page)
  await page
    .getByRole('heading', { name: ui('reminder_section_title') })
    .scrollIntoViewIfNeeded()
  await shot(page, 'account-reminders')
})
