// Push reminders (openspec: reminders): the device switch on the account
// page, a shared device, and the notifications a run sends, through the
// test hooks. The browser's push service is stubbed (support/push.ts).
import { expect, test, type Page } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import { addFlat, flatId, kuusikuja } from './support/flats'
import { setPlus } from './support/plus'
import { USER_AGENTS } from './support/install'
import { pushNotifications, stubPush } from './support/push'
import { runReminders } from './support/reminders'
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

const deviceSwitch = (page: Page) =>
  page.getByRole('switch', { name: /^Notifications on this device/ })

/** Opens the account page and waits until the browser's state is known. */
async function openDeviceSwitch(page: Page) {
  await openAccount(page)
  await expect(deviceSwitch(page)).toBeEnabled()
}

async function turnOn(page: Page) {
  await openDeviceSwitch(page)
  await deviceSwitch(page).click()
  await expect(deviceSwitch(page)).toBeChecked()
}

/** A Plus user with a flat and a tenant whose rent of October 2026 is unpaid. */
async function landlordWithUnpaidRent(page: Page) {
  const email = uniqueEmail('push')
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

test.describe('Turning push reminders on for a device', () => {
  test('Turning push reminders on', async ({ page }, testInfo) => {
    await stubPush(page)
    await signIn(page, uniqueEmail('push'), 'Annika')

    await turnOn(page)
    await checkAccessibility(page, testInfo, 'account, push reminders on')

    await page.reload()
    await waitForHydration(page)
    await expect(deviceSwitch(page)).toBeChecked()
  })

  test('Another device shows its own state', async ({ page, browser }) => {
    const email = uniqueEmail('push')
    await stubPush(page)
    await signIn(page, email, 'Annika')
    await turnOn(page)

    const laptop = await browser.newContext()
    const other = await laptop.newPage()
    await stubPush(other)
    await signIn(other, email)
    await openDeviceSwitch(other)

    await expect(deviceSwitch(other)).not.toBeChecked()
    await laptop.close()
  })

  test('Turning push reminders off', async ({ page }) => {
    const email = uniqueEmail('push')
    await stubPush(page)
    await signIn(page, email, 'Annika')
    await turnOn(page)

    await deviceSwitch(page).click()
    await expect(deviceSwitch(page)).not.toBeChecked()

    await page.reload()
    await waitForHydration(page)
    await expect(deviceSwitch(page)).toBeEnabled()
    await expect(deviceSwitch(page)).not.toBeChecked()
    expect(
      await page.evaluate(() => localStorage.getItem('test-push-subscription')),
    ).toBeNull()
  })

  test('Nothing is asked on page load', async ({ page }, testInfo) => {
    await stubPush(page)
    await signIn(page, uniqueEmail('push'), 'Annika')

    await openDeviceSwitch(page)

    expect(
      await page.evaluate(() => localStorage.getItem('test-push-permission')),
    ).toBeNull()
    await expect(deviceSwitch(page)).not.toBeChecked()
    await checkAccessibility(page, testInfo, 'account, push reminders off')
  })
})

test.describe("A browser that can't receive push reminders", () => {
  test('A browser without push', async ({ page }, testInfo) => {
    await stubPush(page, { supported: false })
    await signIn(page, uniqueEmail('push'), 'Annika')
    await openAccount(page)

    await expect(
      page.getByText(/can't show notifications.*Home Screen/),
    ).toBeVisible()
    await expect(deviceSwitch(page)).toBeDisabled()
    await expect(
      page.getByRole('switch', { name: /Reminders by email/ }),
    ).toBeEnabled()
    await checkAccessibility(page, testInfo, 'account, push unsupported')
  })

  test('Notifications denied', async ({ page }, testInfo) => {
    await stubPush(page, { permission: 'denied' })
    await signIn(page, uniqueEmail('push'), 'Annika')
    await openAccount(page)

    await expect(page.getByText(/Notifications are blocked/)).toBeVisible()
    await expect(deviceSwitch(page)).toBeDisabled()
    await expect(deviceSwitch(page)).not.toBeChecked()
    await checkAccessibility(page, testInfo, 'account, push denied')
  })

  test('Denying the permission when asked', async ({ page }) => {
    const email = uniqueEmail('push')
    await stubPush(page, { answer: 'denied' })
    await signIn(page, email, 'Annika')
    await openDeviceSwitch(page)

    await deviceSwitch(page).click()

    await expect(page.getByText(/Notifications are blocked/)).toBeVisible()
    await expect(deviceSwitch(page)).not.toBeChecked()
    expect(
      await page.evaluate(() => localStorage.getItem('test-push-subscription')),
    ).toBeNull()
  })

  test('No install link in the note on a computer', async ({ page }) => {
    await stubPush(page, { supported: false })
    await signIn(page, uniqueEmail('push'), 'Annika')
    await openAccount(page)

    await expect(page.getByText(/can't show notifications/)).toBeVisible()
    await expect(
      page.getByRole('button', { name: 'How to install Kotivalo' }),
    ).toHaveCount(0)
  })

  test.describe('an iPhone', () => {
    test.use({ userAgent: USER_AGENTS.iphone })

    test('The note links to the install instructions on an iPhone', async ({
      page,
    }) => {
      await stubPush(page, { supported: false })
      await signIn(page, uniqueEmail('push'), 'Annika')
      await openAccount(page)

      await page
        .getByRole('button', { name: 'How to install Kotivalo' })
        .click()
      await expect(
        page.getByRole('dialog', {
          name: 'Install Kotivalo on an iPhone or iPad',
        }),
      ).toBeVisible()
    })
  })
})

test.describe('Push reminders on a shared device', () => {
  test("Signing out turns the device's push reminders off", async ({
    page,
  }) => {
    const { email } = await landlordWithUnpaidRent(page)
    await stubPush(page)
    await turnOn(page)

    await page.getByRole('button', { name: 'Sign out' }).click()
    await page.waitForURL('/sign-in')

    expect(
      await page.evaluate(() => localStorage.getItem('test-push-subscription')),
    ).toBeNull()
    const run = await runReminders(page.request, email, '2026-10-06', 'push')
    expect(run.sent).toBe(0)
  })

  test('Another account signs in on the device', async ({ page }) => {
    const annika = uniqueEmail('push')
    await stubPush(page)
    await signIn(page, annika, 'Annika')
    await turnOn(page)
    // Annika's session expires; Jussi signs in on the same browser.
    await page.context().clearCookies({ name: /^(?!kotivalo_locale$)/ })

    await signIn(page, uniqueEmail('push'), 'Jussi')
    await openDeviceSwitch(page)

    await expect(deviceSwitch(page)).not.toBeChecked()
    expect(
      await page.evaluate(() => localStorage.getItem('test-push-subscription')),
    ).toBeNull()
  })

  test('The same account signs in again', async ({ page }) => {
    const annika = uniqueEmail('push')
    await stubPush(page)
    await signIn(page, annika, 'Annika')
    await turnOn(page)
    await page.context().clearCookies({ name: /^(?!kotivalo_locale$)/ })

    await signIn(page, annika)
    await openDeviceSwitch(page)

    await expect(deviceSwitch(page)).toBeChecked()
  })
})

test.describe('The reminder notification', () => {
  test('One reminder', async ({ page }) => {
    const { email, id } = await landlordWithUnpaidRent(page)
    await stubPush(page)
    await turnOn(page)

    const run = await runReminders(page.request, email, '2026-10-06', 'push')

    expect(run).toEqual({ sent: 1, leftOver: 0, failed: 0, devices: 1 })
    const [notification] = await pushNotifications(page.request, email)
    expect(notification).toMatchObject({
      title: 'Rent late',
      body: 'Koivupolku 7 A 4',
    })
    expect(JSON.stringify(notification)).not.toMatch(/Aino|890/)
    expect(notification.path).toBe(
      `/properties/${id}/rent/${notification.path.split('/')[4] ?? ''}/2026-10`,
    )
    await page.goto(notification.path)
    await waitForHydration(page)
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'October',
    )
  })

  test('No notification without reminders', async ({ page }) => {
    const { email } = await landlordWithUnpaidRent(page)
    await stubPush(page)
    await turnOn(page)

    // The due date itself: nothing is late yet.
    const run = await runReminders(page.request, email, '2026-10-05', 'push')

    expect(run.sent).toBe(0)
    expect(await pushNotifications(page.request, email)).toEqual([])
  })
})
