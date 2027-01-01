// Buying Kotivalo Plus and managing it (openspec: plus-subscription), on the
// fake payment provider (PAYMENTS=fake). The server's scenarios are Workers
// tests in src/features/plus-subscription/.
import {
  expect,
  test,
  type Locator,
  type Page,
  type TestInfo,
} from '@playwright/test'
import { deleteAccount, openDeleteAccount } from './support/account-deletion'
import { checkAccessibility } from './support/axe'
import { useFinnish } from './support/data-export'
import { addFlat, flatId, kuusikuja } from './support/flats'
import {
  answerPayment,
  buyPlus,
  closeNewPurchases,
  closeSelling,
  endSubscription,
  manageSubscription,
  openPayment,
} from './support/payments'
import { setPlus } from './support/plus'
import { inbox, signIn, uniqueEmail, waitForHydration } from './support/sign-in'
import { addTenant, aino } from './support/tenancies'

/** Annika signs in: a new account, on the free tier. */
async function annika(page: Page): Promise<string> {
  const email = uniqueEmail('plus')
  await signIn(page, email, 'Annika')
  return email
}

async function openAccount(page: Page) {
  await page.goto('/account')
  await waitForHydration(page)
}

const plusCard = (page: Page) =>
  page.getByRole('region', { name: 'Kotivalo Plus' })
const freeCard = (page: Page) =>
  page.getByRole('region', { name: 'Free version' })
const buyLink = (page: Page) =>
  page.getByRole('link', { name: 'Get Kotivalo Plus' })

async function checkBothSchemes(page: Page, testInfo: TestInfo, label: string) {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    // Buttons fade to the other scheme's colours: scan a page drawn in it.
    await page.reload()
    await checkAccessibility(page, testInfo, `${label}, ${colorScheme}`)
  }
}

test.describe('Where Kotivalo Plus is sold', () => {
  test('The purchase page is closed when nothing is sold', async ({ page }) => {
    await annika(page)
    await closeSelling(page)

    for (const path of ['/plus', '/plus/ready']) {
      await page.goto(path)
      await expect(page).toHaveURL(/\/account$/)
    }

    await expect(freeCard(page)).toBeVisible()
    await expect(buyLink(page)).toHaveCount(0)
  })

  test('New purchases are closed', async ({ page }) => {
    await annika(page)
    await closeNewPurchases(page)

    await page.goto('/plus')
    await expect(page).toHaveURL(/\/account$/)

    await expect(freeCard(page)).toBeVisible()
    await expect(buyLink(page)).toHaveCount(0)
  })

  test('A subscriber manages and withdraws while new purchases are closed', async ({
    page,
  }) => {
    await annika(page)
    await buyPlus(page)
    await closeNewPurchases(page)
    await openAccount(page)

    await expect(plusCard(page)).toContainText('€49.00')
    await expect(
      plusCard(page).getByRole('button', { name: 'Manage subscription' }),
    ).toBeVisible()
    await expect(
      plusCard(page).getByRole('button', { name: 'End subscription' }),
    ).toBeVisible()
    await page.getByRole('link', { name: 'Withdraw from the purchase' }).click()
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Confirm withdrawal' }).click()

    await expect(page.getByRole('status')).toContainText(
      '€49.00 has been refunded',
    )
    await openAccount(page)
    await expect(freeCard(page)).toBeVisible()
  })

  test('A payment page opened before the closing is honoured', async ({
    page,
  }) => {
    await annika(page)
    await openPayment(page)
    await closeNewPurchases(page)

    await answerPayment(page, 'pay')

    await expect(page).toHaveURL(/\/plus\/ready$/)
    await expect(
      page.getByRole('heading', { name: 'You now have Kotivalo Plus' }),
    ).toBeVisible()
  })

  test('the withdrawal page is closed when nothing is sold', async ({
    page,
  }) => {
    await annika(page)
    // With a purchase to withdraw from, only the closed selling redirects.
    await buyPlus(page)
    await page.goto('/plus/withdraw')
    await expect(page).toHaveURL(/\/plus\/withdraw$/)

    await closeSelling(page)
    await page.goto('/plus/withdraw')

    await expect(page).toHaveURL(/\/account$/)
  })
})

test.describe('The Kotivalo Plus card on the account page', () => {
  test('A free user can buy Plus from the card', async ({ page }) => {
    await annika(page)
    await openAccount(page)

    await expect(
      freeCard(page).getByRole('link', { name: 'Get Kotivalo Plus' }),
    ).toBeVisible()
  })
})

/** Checks that `upper` is shown, and above `lower` on the page. */
async function expectAbove(upper: Locator, lower: Locator) {
  await expect(upper).toBeVisible()
  await expect(lower).toBeVisible()
  const [a, b] = await Promise.all([upper.boundingBox(), lower.boundingBox()])
  expect(a?.y ?? Infinity).toBeLessThan(b?.y ?? 0)
}

test.describe('The purchase page', () => {
  test('The purchase page shows both prices', async ({ page }, testInfo) => {
    await annika(page)
    await useFinnish(page)
    await page.goto('/plus')
    await waitForHydration(page)

    const year = page.getByRole('radio', { name: /^Vuosi/ })
    await expect(year).toBeChecked()
    await expect(year).toHaveAccessibleName(/49,00\s€.*Säästät 9,80\s€/)
    await expect(
      page.getByRole('radio', { name: /^Kuukausi.*4,90\s€/ }),
    ).not.toBeChecked()
    const terms = page.getByText(/^Tilaus uusiutuu, .*14 päivän kuluessa/)
    const buy = page.getByRole('button', { name: 'Hanki Kotivalo Plus' })
    const payment = page.getByText(/^Maksat kortilla/)
    const accept = page.getByRole('checkbox', {
      name: 'Olen lukenut käyttöehdot ja hyväksyn ne',
    })
    await expect(accept).not.toBeChecked()
    const seller = page.getByRole('region', { name: 'Myyjä' })
    const tops = await Promise.all(
      [terms, payment, accept, buy, seller].map(
        async (part) => (await part.boundingBox())?.y,
      ),
    )
    expect(tops).toEqual([...tops].sort((a, b) => (a ?? 0) - (b ?? 0)))
    await checkBothSchemes(page, testInfo, 'purchase page')
  })

  test('Receipt reading is a benefit', async ({ page }) => {
    await annika(page)
    await page.goto('/plus')
    await waitForHydration(page)

    await expect(
      page.getByText('Receipt and charge invoice reading', { exact: true }),
    ).toBeVisible()
    await expect(page.getByText('Up to 20 pages are read a day.')).toBeVisible()
  })

  test('Buying needs accepting the terms', async ({ page }) => {
    await annika(page)
    await page.goto('/plus')
    await waitForHydration(page)
    const buy = page.getByRole('button', { name: 'Get Kotivalo Plus' })

    await buy.click()

    await expect(page).toHaveURL(/\/plus$/)
    await expect(
      page.getByText('Accept the terms of use before you subscribe.'),
    ).toBeVisible()
    await page
      .getByRole('checkbox', {
        name: 'I have read and accept the terms of use',
      })
      .check()
    await buy.click()
    await expect(
      page.getByRole('heading', { name: 'Fake payment page' }),
    ).toBeVisible()
  })

  test('The purchase page tells how a price change is told', async ({
    page,
  }) => {
    await annika(page)
    await useFinnish(page)
    await page.goto('/plus')
    await waitForHydration(page)

    const told = page.getByText(
      /Jos hinta muuttuu, kerromme siitä sähköpostilla vähintään kuukautta etukäteen/,
    )
    await expectAbove(
      told,
      page.getByRole('button', { name: 'Hanki Kotivalo Plus' }),
    )
    await expect(page.getByText(/samaan hintaan/)).toHaveCount(0)
  })

  test('The purchase page leads to the terms of sale', async ({ page }) => {
    await annika(page)
    await useFinnish(page)
    await page.goto('/plus')
    await waitForHydration(page)

    await page
      .getByRole('link', { name: 'Kotivalo Plussan myyntiehdot' })
      .click()

    await expect(page).toHaveURL(/\/terms\?from=%2Fplus#myyntiehdot$/)
    await expect(
      page.getByRole('heading', { name: 'Kotivalo Plussan myyntiehdot' }),
    ).toBeInViewport()

    await page.getByRole('link', { name: 'Takaisin' }).click()
    await expect(page).toHaveURL(/\/plus$/)
  })

  test('The liability for defects is told before the order', async ({
    page,
  }) => {
    await annika(page)
    await useFinnish(page)
    await page.goto('/plus')
    await waitForHydration(page)

    await expectAbove(
      page.getByText(/Kotivalo Plussaa koskee lakisääteinen virhevastuu/),
      page.getByRole('button', { name: 'Hanki Kotivalo Plus' }),
    )
  })

  test('No coming features on the purchase page', async ({ page }) => {
    await annika(page)
    await useFinnish(page)
    await page.goto('/plus')
    await waitForHydration(page)

    await expect(
      page.getByRole('heading', { name: 'Kotivalo Plus' }),
    ).toBeVisible()
    for (const coming of [/Tulossa Plussaan/, /vuokrasopimu/i, /näkymä/i]) {
      await expect(page.getByRole('main')).not.toContainText(coming)
    }
  })

  test('Tax questions are a benefit', async ({ page }) => {
    await annika(page)
    await page.goto('/plus')
    await waitForHydration(page)

    await expect(page.getByText('Tax questions', { exact: true })).toBeVisible()
    await expect(
      page.getByText(
        "Ask in your own words, and AI answers from the Tax Administration's guidance, with quotes. Up to 10 questions are answered a day.",
      ),
    ).toBeVisible()
  })

  test('Opening the purchase page from the account page', async ({ page }) => {
    await annika(page)
    await openAccount(page)

    await buyLink(page).click()

    await expect(page).toHaveURL(/\/plus$/)
  })

  test('Opening the purchase page at the flat limit', async ({ page }) => {
    await annika(page)
    await addFlat(page, { ...kuusikuja, streetAddress: 'Koivupolku 7 A 4' })
    await page.goto('/properties/new')
    await waitForHydration(page)

    await page.getByRole('link', { name: 'Learn about Kotivalo Plus' }).click()

    await expect(page).toHaveURL(/\/plus$/)
  })

  test('A Plus user is not sold a second Plus', async ({ page }) => {
    await setPlus(page.request, await annika(page))

    await page.goto('/plus')

    await expect(page).toHaveURL(/\/account$/)
  })

  test('The purchase page needs a signed-in user', async ({ page }) => {
    await page.goto('/plus')

    await expect(page).toHaveURL(/\/sign-in/)
  })
})

test.describe("The seller's details", () => {
  test('The purchase page names the seller', async ({ page }) => {
    await annika(page)
    await useFinnish(page)
    await page.goto('/plus')
    await waitForHydration(page)

    const seller = page.getByRole('region', { name: 'Myyjä' })
    for (const part of [
      'Oskari Kosonen',
      '3675431-4',
      'tuki@kotivalo.app',
      'www.kuluttajariita.fi',
    ]) {
      await expect(seller).toContainText(part)
    }
  })
})

test.describe('Paying for Kotivalo Plus', () => {
  test('Buying a year of Plus', async ({ page }) => {
    await annika(page)

    await buyPlus(page)

    await openAccount(page)
    await expect(plusCard(page)).toContainText(/€49\.00\sa year/)
  })

  test('Buying by the month', async ({ page }) => {
    await annika(page)

    await buyPlus(page, 'Month')

    await openAccount(page)
    await expect(plusCard(page)).toContainText(/€4\.90\sa month/)
  })

  test('Leaving the payment page buys nothing', async ({ page }) => {
    await annika(page)
    await openPayment(page)

    await answerPayment(page, 'leave')

    await expect(page).toHaveURL(/\/plus$/)
    await openAccount(page)
    await expect(freeCard(page)).toBeVisible()
  })
})

test.describe('The page after buying', () => {
  test('What to turn on after buying', async ({ page }, testInfo) => {
    await annika(page)
    await addFlat(page, kuusikuja)
    const id = await flatId(page, kuusikuja.streetAddress)
    await addTenant(page, id, aino)

    await buyPlus(page)
    await waitForHydration(page)

    const todo = page.getByRole('region', { name: 'Still to turn on' })
    await expect(
      todo.getByRole('link', { name: kuusikuja.streetAddress }),
    ).toHaveAttribute('href', `/properties/${id}/tenancy`)
    await expect(todo).toContainText('Notifications on this device')
    await expect(
      page
        .getByRole('region', { name: 'Already working' })
        .getByRole('link', { name: 'Open the statistics' }),
    ).toBeVisible()
    await checkBothSchemes(page, testInfo, 'page after buying')

    await page.getByRole('link', { name: 'Done' }).click()
    await expect(page).toHaveURL(/\/$/)
  })

  test('Nothing to set up for rent invoices', async ({ page }) => {
    await annika(page)

    await buyPlus(page)

    await expect(page.getByText(/^Rent invoices: add the account/)).toHaveCount(
      0,
    )
    await page.getByRole('link', { name: 'Add a flat' }).click()
    await expect(page).toHaveURL(/\/properties\/new$/)
  })

  test('The payment is still being confirmed', async ({ page }, testInfo) => {
    await annika(page)
    await openPayment(page)

    await answerPayment(page, 'unconfirmed')

    await expect(
      page.getByRole('heading', { name: 'Your payment is being confirmed' }),
    ).toBeVisible()
    await expect(page.getByText('You now have Kotivalo Plus')).toHaveCount(0)
    await checkAccessibility(page, testInfo, 'payment being confirmed')
  })

  test('a user who has bought nothing is sent to the purchase page', async ({
    page,
  }) => {
    await annika(page)

    await page.goto('/plus/ready')

    await expect(page).toHaveURL(/\/plus$/)
  })
})

test.describe('The order confirmation email', () => {
  test('The confirmation arrives after buying', async ({ page, context }) => {
    const email = await annika(page)
    await openPayment(page)
    // The language of the account is the language of the email.
    const other = await context.newPage()
    await useFinnish(other)

    await answerPayment(page, 'pay')
    await expect(
      page.getByRole('heading', { name: 'Kotivalo Plus on käytössäsi' }),
    ).toBeVisible()

    const orders = (await inbox(page.request, email)).filter(
      ({ subject }) => subject === 'Tilausvahvistus: Kotivalo Plus',
    )
    expect(orders).toHaveLength(1)
    const [{ text }] = orders
    const nextYear = new Date().getFullYear() + 1
    expect(text).toMatch(/49,00\s€\svuodessa/)
    expect(text).toMatch(
      new RegExp(
        `uusiutuu seuraavan kerran \\d+\\.\\d+\\.${String(nextYear)}`,
        'u',
      ),
    )
    expect(text).toContain('Voit päättää tilauksen milloin tahansa')
    expect(text).toContain('Voit peruuttaa oston')
    for (const part of [
      'Kotivalo Plussaan kuuluu',
      'Oskari Kosonen, Y-tunnus 3675431-4',
      'www.kuluttajariita.fi',
      'Peruuttamislomake',
      'suorittamista (*): Kotivalo Plus',
      'Kotivalo Plussan myyntiehdot',
      'Myyjällä on lakisääteinen vastuu digitaalisen palvelun virheistä.',
      'Teillä on oikeus peruuttaa tämä sopimus 14 päivän kuluessa',
    ]) {
      expect(text).toContain(part)
    }
  })
})

test.describe('Managing the subscription', () => {
  test('Ending the subscription keeps Plus until the period ends', async ({
    page,
  }) => {
    await annika(page)
    await buyPlus(page)

    await endSubscription(page)

    await expect(page).toHaveURL(/\/account$/)
    await expect(plusCard(page)).toContainText(
      new RegExp(
        `The subscription ends on \\d\\d/\\d\\d/${String(new Date().getFullYear() + 1)}`,
      ),
    )
  })

  test('Going back with the browser shows the current state', async ({
    page,
  }) => {
    await annika(page)
    await buyPlus(page)
    await openAccount(page)
    await page.getByRole('button', { name: 'Manage subscription' }).click()
    const end = page.locator('button[value^="end_at_period_end:"]').first()
    await expect(end).toBeVisible()
    // Ends it there without the provider sending her back.
    await page.request.post(page.url(), {
      form: { action: (await end.getAttribute('value')) ?? '' },
      maxRedirects: 0,
    })

    await page.goBack()

    await expect(plusCard(page)).toContainText('The subscription ends on')
    await expect(page).toHaveURL(/\/account$/)
  })

  test('A failed payment is shown', async ({ page }, testInfo) => {
    await annika(page)
    await buyPlus(page)

    await manageSubscription(page, 'fail_renewal')

    await expect(plusCard(page)).toContainText('The last payment failed')
    await expect(
      plusCard(page).getByRole('button', { name: 'Manage subscription' }),
    ).toBeVisible()
    await checkBothSchemes(page, testInfo, 'card with a failed payment')
  })

  test('Plus granted by hand has nothing to manage', async ({ page }) => {
    await setPlus(page.request, await annika(page))
    await openAccount(page)

    await expect(plusCard(page)).toBeVisible()
    await expect(plusCard(page)).not.toContainText('€')
    await expect(
      page.getByRole('button', { name: 'Manage subscription' }),
    ).toHaveCount(0)
  })

  test('the end after the retries brings the free tier back', async ({
    page,
  }) => {
    await annika(page)
    await buyPlus(page)

    await manageSubscription(page, 'give_up')

    await expect(freeCard(page)).toBeVisible()
    await expect(buyLink(page)).toBeVisible()
  })
})

test.describe('Withdrawing from the purchase', () => {
  test('Withdrawing refunds and ends Plus', async ({ page }, testInfo) => {
    const email = await annika(page)
    await buyPlus(page)
    await openAccount(page)

    await page.getByRole('link', { name: 'Withdraw from the purchase' }).click()
    await expect(page).toHaveURL(/\/plus\/withdraw$/)
    await expect(page.getByLabel('Your name')).toHaveValue('Annika')
    await checkBothSchemes(page, testInfo, 'withdrawal page')
    await page.getByRole('button', { name: 'Confirm withdrawal' }).click()

    await expect(page.getByRole('status')).toContainText(
      '€49.00 has been refunded',
    )
    await checkAccessibility(page, testInfo, 'withdrawal done')
    const confirmations = (await inbox(page.request, email)).filter(
      ({ subject }) => subject.startsWith('Confirmation: you have withdrawn'),
    )
    expect(confirmations).toHaveLength(1)
    expect(confirmations[0].text).toMatch(
      /On \d\d\/\d\d\/\d{4}.*\d\d:\d\d.*Annika gave notice/,
    )
    await page.getByRole('button', { name: 'Back to account' }).last().click()
    await expect(freeCard(page)).toBeVisible()

    await page.goto('/plus/withdraw')
    await expect(page).toHaveURL(/\/account$/)
  })

  test('Going back withdraws nothing', async ({ page }) => {
    await annika(page)
    await buyPlus(page)
    await page.goto('/plus/withdraw')
    await waitForHydration(page)

    await page.getByRole('button', { name: 'Go back' }).click()

    await expect(page).toHaveURL(/\/account$/)
    await expect(plusCard(page)).toContainText('Renews on')
  })
})

test.describe('The subscription ends with the account', () => {
  test('The deletion page tells about the subscription', async ({ page }) => {
    const email = await annika(page)
    await buyPlus(page)

    await openDeleteAccount(page)

    await expect(
      page.getByText('Your Kotivalo Plus subscription ends at once'),
    ).toContainText('the time left is not refunded')
    await expect(
      page.getByRole('link', { name: 'Withdraw from the purchase' }),
    ).toHaveAttribute('href', '/plus/withdraw')

    await deleteAccount(page, email)
  })

  test('a free user reads nothing about a subscription', async ({ page }) => {
    await annika(page)

    await openDeleteAccount(page)

    await expect(page.getByText(/subscription/)).toHaveCount(0)
  })
})
