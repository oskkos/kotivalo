// Muistutukset: the account page's Ilmoitukset section, the email switch, the
// change notifications switch and the device switch, with the browser's push
// service stubbed.
import { expect, test } from '@playwright/test'
import { stubPush } from '../../../e2e/support/push'
import { waitForHydration } from '../../../e2e/support/sign-in'
import { shot } from './shot'
import { ui, uiPattern } from './ui'

test('The reminder switch on the account page', async ({ page }) => {
  await page.goto('/account')
  await waitForHydration(page)
  // The section's heading at the top, so its switches fit below it.
  await page
    .getByRole('heading', { name: ui('reminder_section_title') })
    .evaluate((heading) => {
      heading.scrollIntoView({ block: 'start' })
    })
  await shot(page, 'account-reminders')
})

test('Turning push reminders on for this device', async ({ page }) => {
  await stubPush(page)
  await page.goto('/account')
  await waitForHydration(page)
  // Anchored: the change notifications switch's help names this switch, and
  // each row's help is part of its switch's name.
  const device = page.getByRole('switch', {
    name: new RegExp(`^${uiPattern('reminder_push_switch_label').source}`),
  })
  await expect(device).toBeEnabled()
  if (!(await device.isChecked())) {
    await device.click()
  }
  await expect(device).toBeChecked()
  await device.scrollIntoViewIfNeeded()
  await shot(page, 'account-push-on')
  // Leave the demo account's devices as they were for the other shots.
  await device.click()
  await expect(device).not.toBeChecked()
})
