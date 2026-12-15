// Email reminders (openspec: reminders). The account page's switch here; the
// reminder emails themselves further down, through the test hook.
import { expect, test, type Page } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import { addFlat, flatId, kuusikuja } from './support/flats'
import { setPlus } from './support/plus'
import { linkPaths, reminderEmails, runReminders } from './support/reminders'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'
import { addTenant, aino } from './support/tenancies'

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
      page.getByText(
        'Reminders and change notifications come with Kotivalo Plus.',
      ),
    ).toBeVisible()
    await expect(reminderSwitch(page)).toBeEnabled()
  })

  test('The section has an email switch and a device switch', async ({
    page,
  }, testInfo) => {
    await signIn(page, uniqueEmail('muistutus'), 'Annika')

    await openAccount(page)

    const section = page.getByRole('region', { name: 'Notifications' })
    await expect(section.getByRole('switch')).toHaveCount(2)
    await expect(section.getByRole('switch').first()).toHaveAccessibleName(
      /Reminders by email/,
    )
    await expect(section.getByRole('switch').last()).toHaveAccessibleName(
      /^Notifications on this device/,
    )
    await checkAccessibility(page, testInfo, 'notifications section')
  })
})

/** A Plus user with a flat and a tenant whose rent of October 2026 is unpaid. */
async function landlordWithUnpaidRent(page: Page) {
  const email = uniqueEmail('muistutus')
  await signIn(page, email, 'Annika')
  await setPlus(page.request, email)
  await addFlat(page, koivupolku)
  const id = await flatId(page, koivupolku.streetAddress)
  await addTenant(page, id, {
    ...aino,
    start: '01/10/2026',
    rent: '890',
    dueDay: '5',
  })
  return { email, id }
}

test.describe('The daily reminder email', () => {
  test('The email links to turning reminders off', async ({ page }) => {
    const { email, id } = await landlordWithUnpaidRent(page)

    // The day after the due date, the 5th.
    const run = await runReminders(page.request, email, '2026-10-06')
    expect(run).toEqual({ sent: 1, leftOver: 0, failed: 0 })

    const [message] = await reminderEmails(page.request, email)
    expect(message.subject).toBe('Kotivalo: 1 reminder')
    expect(message.text).toContain('Koivupolku 7 A 4')
    expect(message.text).toContain('Aino Koski')

    const paths = linkPaths(message.text)
    const month = paths.find((path) =>
      path.startsWith(`/properties/${id}/rent/`),
    )
    expect(month).toMatch(/\/2026-10$/)
    await page.goto(month ?? '')
    await waitForHydration(page)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'October',
    )

    const account = paths.find((path) => path === '/account')
    await page.goto(account ?? '')
    await waitForHydration(page)
    await expect(
      page.getByRole('heading', { level: 2, name: 'Notifications' }),
    ).toBeVisible()
    await expect(reminderSwitch(page)).toBeChecked()
  })

  test('No email without reminders', async ({ page }) => {
    const { email } = await landlordWithUnpaidRent(page)

    // The due date itself: nothing is late yet.
    const run = await runReminders(page.request, email, '2026-10-05')

    expect(run).toEqual({ sent: 0, leftOver: 0, failed: 0 })
    expect(await reminderEmails(page.request, email)).toEqual([])
  })
})
