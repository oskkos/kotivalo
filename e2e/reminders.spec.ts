// Email reminders (openspec: reminders). The account page's switch here; the
// reminder emails themselves further down, through the test hook.
import { expect, test, type Page } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import { addFlat, kuusikuja } from './support/flats'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'

const koivupolku = {
  ...kuusikuja,
  streetAddress: 'Koivupolku 7 A 4',
  ownedSince: '12/06/2022',
}

async function openAccount(page: Page): Promise<void> {
  await page.goto('/account')
  await waitForHydration(page)
}

const reminderSwitch = (page: Page) =>
  page.getByRole('switch', { name: /Reminders by email/ })

test.describe('Turning email reminders on and off', () => {
  test('Reminders are on for a new account', async ({ page }, testInfo) => {
    await signIn(page, uniqueEmail('muistutus'), 'Annika')
    await openAccount(page)

    await expect(
      page.getByRole('heading', { level: 2, name: 'Notifications' }),
    ).toBeVisible()
    await expect(reminderSwitch(page)).toBeChecked()
    await checkAccessibility(page, testInfo, 'account, reminders')
  })

  test('Turning reminders off', async ({ page }) => {
    await signIn(page, uniqueEmail('muistutus'), 'Annika')
    await openAccount(page)

    await reminderSwitch(page).click()
    await expect(reminderSwitch(page)).not.toBeChecked()
    await expect(reminderSwitch(page)).toBeEnabled()

    await page.reload()
    await waitForHydration(page)
    await expect(reminderSwitch(page)).not.toBeChecked()

    await reminderSwitch(page).click()
    await expect(reminderSwitch(page)).toBeChecked()
  })

  test('Without a covered flat the section says reminders come with Plus', async ({
    page,
  }) => {
    await signIn(page, uniqueEmail('muistutus'), 'Annika')
    await addFlat(page, koivupolku)

    await openAccount(page)

    await expect(
      page.getByText('Reminders come with Kotivalo Plus.'),
    ).toBeVisible()
    await expect(reminderSwitch(page)).toBeEnabled()
  })
})
