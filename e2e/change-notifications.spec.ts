// Change notifications (openspec: change-notifications): the switch on the
// account page, and the notification a co-owner's or member's change sends to
// the others' devices, read through the test hook. The browser's push
// service is stubbed (support/push.ts). The browser's language is English.
//
// The owner adds and shares the flat before getting Plus, so neither of them
// has a recorded change before the test's own: a change recorded in the 10
// minutes before would make the first notification a grouped one.
import { expect, test, type Browser, type Page } from '@playwright/test'
import { checkAccessibility } from './support/axe'
import { kuusikuja } from './support/flats'
import { setPlusOf } from './support/plus'
import { pushNotifications, stubPush, turnOnPush } from './support/push'
import { accepted } from './support/sharing'
import { signIn, uniqueEmail, waitForHydration } from './support/sign-in'
import { addTenant, aino } from './support/tenancies'
import { logEntry } from './support/transactions'

const lastYear = new Date().getFullYear() - 1
const repair = {
  category: 'Annual repair',
  amount: '120',
  date: `12/11/${String(lastYear)}`,
}

const changeSwitch = (page: Page) =>
  page.getByRole('switch', {
    name: /^Notify me when someone else changes a flat's details/,
  })

async function openAccount(page: Page) {
  await page.goto('/account')
  await waitForHydration(page)
}

/**
 * Annika owns Kuusikuja 3 B 12, covered by her Plus, and Jussi is its member
 * with push on on his phone. Annika's own phone has push on too.
 */
async function sharedWithJussi(page: Page, browser: Browser) {
  const { id, jussi, jussiEmail } = await accepted(page, browser)
  await stubPush(jussi)
  await turnOnPush(jussi)
  await stubPush(page)
  await turnOnPush(page)
  await setPlusOf(page)
  const annikaEmail = await page
    .getByText(/@example\.com$/)
    .first()
    .textContent()
  return { id, jussi, jussiEmail, annikaEmail: annikaEmail ?? '' }
}

/** Waits for the notifications sent after the response. */
async function notificationsOf(page: Page, email: string, count: number) {
  await expect
    .poll(async () => (await pushNotifications(page.request, email)).length)
    .toBe(count)
  return pushNotifications(page.request, email)
}

test.describe('Turning change notifications on and off', () => {
  test('Change notifications are on for a new account', async ({
    page,
  }, testInfo) => {
    await signIn(page, uniqueEmail('muutos'), 'Annika')

    await openAccount(page)

    await expect(changeSwitch(page)).toBeChecked()
    await expect(changeSwitch(page)).toHaveAccessibleDescription(
      /Notifications on this device.*no amounts/,
    )
    await checkAccessibility(page, testInfo, 'notifications section')
  })

  test('Turning change notifications off', async ({ page }) => {
    await signIn(page, uniqueEmail('muutos'), 'Annika')
    await openAccount(page)

    await changeSwitch(page).click()
    await expect(changeSwitch(page)).not.toBeChecked()
    await openAccount(page)

    await expect(changeSwitch(page)).not.toBeChecked()
  })
})

test.describe('Who gets a change notification', () => {
  test('A co-owner gets a notification of an entry', async ({
    page,
    browser,
  }) => {
    const { id, jussiEmail, annikaEmail } = await sharedWithJussi(page, browser)

    await logEntry(page, id, repair)

    expect(await notificationsOf(page, jussiEmail, 1)).toHaveLength(1)
    expect(await pushNotifications(page.request, annikaEmail)).toEqual([])
  })
})

test.describe('The change notification', () => {
  test('An entry added by a co-owner', async ({ page, browser }) => {
    const { id, jussi, jussiEmail } = await sharedWithJussi(page, browser)

    await logEntry(page, id, repair)

    const [notification] = await notificationsOf(page, jussiEmail, 1)
    expect(notification).toMatchObject({
      title: 'Entry added',
      body: `Annika · ${kuusikuja.streetAddress}`,
      path: `/properties/${id}/changes`,
      renotify: true,
    })
    expect(JSON.stringify(notification)).not.toMatch(/120/)

    await jussi.goto(notification.path)
    await expect(
      jussi.getByRole('heading', { name: 'Change history', level: 1 }),
    ).toBeVisible()
    await expect(jussi.getByRole('listitem').first()).toContainText(
      'Entry added',
    )
  })

  test("A new tenant without the tenant's name", async ({ page, browser }) => {
    const { id, jussiEmail } = await sharedWithJussi(page, browser)

    await addTenant(page, id, aino)

    const [notification] = await notificationsOf(page, jussiEmail, 1)
    expect(notification).toMatchObject({
      title: 'Tenant added',
      body: `Annika · ${kuusikuja.streetAddress}`,
    })
    expect(JSON.stringify(notification)).not.toContain(aino.name)
  })
})

test.describe("Grouping a person's changes into one notification", () => {
  test('Three changes in a row', async ({ page, browser }) => {
    const { id, jussiEmail } = await sharedWithJussi(page, browser)

    await logEntry(page, id, repair)
    await notificationsOf(page, jussiEmail, 1)
    await logEntry(page, id, { ...repair, amount: '80' })

    const [first, second] = await notificationsOf(page, jussiEmail, 2)
    expect(first.renotify).toBe(true)
    expect(second).toMatchObject({
      title: 'Annika made 2 changes',
      body: kuusikuja.streetAddress,
      tag: first.tag,
      renotify: false,
    })
  })
})
