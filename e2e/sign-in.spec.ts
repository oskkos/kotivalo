import { expect, test, type Browser } from '@playwright/test'
import {
  codeFor,
  enterCode,
  giveName,
  inbox,
  requestCode,
  signIn,
  uniqueEmail,
  useOwnClientIp,
  waitForHydration,
} from './support/sign-in'
import { ENGLISH, FINNISH, NOTHING_SAVED } from './support/language'

test.use(FINNISH)

test.describe('Sign in with an emailed code', () => {
  test('A new address creates an account and signs in', async ({ page }) => {
    const email = uniqueEmail('uusi')
    await enterCode(page, email)
    await expect(page).toHaveURL('/welcome?redirect=%2F')
    await giveName(page, 'Uusi')
    await expect(page).toHaveURL('/')
    // The flats list, empty for the new account.
    await expect(
      page.getByRole('heading', { name: 'Lisää ensimmäinen asuntosi' }),
    ).toBeVisible()
    await page.getByRole('link', { name: 'Tili' }).click()
    await expect(page.getByText(email)).toBeVisible()
    // The name was stored: the name step isn't shown again.
    await page.goto('/welcome')
    await expect(page).toHaveURL('/')
  })

  test('An empty address asks for one', async ({ page }) => {
    await page.goto('/sign-in')
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Lähetä koodi' }).click()
    await expect(page.getByText('Kirjoita sähköpostiosoite.')).toBeVisible()
    await expect(page.getByText('Tarkista sähköpostiosoite')).toHaveCount(0)
    // No code was requested: still on the email step.
    await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(
      /syötä koodi/i,
    )
  })

  test('An existing user signs in to the same account', async ({
    page,
    browser,
  }) => {
    const email = uniqueEmail('omistaja')
    await signIn(page, email)

    const other = await browser.newPage(FINNISH)
    await signIn(other, email)
    await expect(other).toHaveURL('/')
    await other.close()
  })
})

test.describe('Rejecting wrong and expired codes', () => {
  test('A wrong code shows an error', async ({ page }) => {
    const email = uniqueEmail('vaara')
    await useOwnClientIp(page)
    await requestCode(page, email)
    const code = await codeFor(page.request, email)

    const field = page.getByLabel('Kirjautumiskoodi')
    await field.fill(code === '000000' ? '111111' : '000000')

    await expect(field).toHaveAttribute('aria-invalid', 'true')
    await expect(field).toHaveAccessibleDescription(
      'Koodi ei ole oikein. Tarkista koodi ja yritä uudelleen.',
    )
    await expect(page).toHaveURL('/sign-in')
  })
})

test.describe('Requesting a new code', () => {
  test('A new code can be requested after 30 seconds', async ({ page }) => {
    await page.clock.install()
    const email = uniqueEmail('uudelleen')
    await useOwnClientIp(page)
    await requestCode(page, email)
    const resend = page.getByRole('button', { name: 'Lähetä uusi koodi' })

    await page.clock.runFor(10_000)
    await expect(resend).toBeDisabled()
    await expect(
      page.getByText('Voit pyytää uuden koodin 0:20 kuluttua.'),
    ).toBeVisible()

    await page.clock.runFor(20_000)
    await expect(resend).toBeEnabled()
    await resend.click()
    await codeFor(page.request, email, 2)
    expect(await inbox(page.request, email)).toHaveLength(2)
  })

  test('Changing the address goes back to the email step', async ({ page }) => {
    const email = uniqueEmail('vaihda')
    await useOwnClientIp(page)
    await requestCode(page, email)

    await page.getByRole('button', { name: 'Vaihda sähköpostiosoite' }).click()

    await expect(page.getByRole('textbox', { name: 'Sähköposti' })).toHaveValue(
      email,
    )
  })
})

test.describe('Choosing the language before sign-in', () => {
  test.describe('in an English browser', () => {
    test.use({ locale: 'en-US', storageState: NOTHING_SAVED })

    test('The sign-in page is in Finnish without a choice', async ({
      page,
    }) => {
      await page.goto('/sign-in')
      await expect(page.locator('html')).toHaveAttribute('lang', 'fi')
    })

    test('A language in the address is kept as the choice', async ({
      page,
      context,
    }) => {
      await page.goto('/sign-in?language=sv')
      await expect(page).toHaveURL('/sign-in')
      await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
      const cookies = await context.cookies()
      expect(cookies.find((c) => c.name === 'kotivalo_locale')?.value).toBe(
        'sv',
      )
    })
  })

  test('Choosing Swedish on the sign-in page', async ({ page, context }) => {
    await page.goto('/sign-in')
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Kieli: Suomi' }).click()
    await page.getByRole('menuitem', { name: 'Svenska' }).click()

    await expect(
      page.getByRole('heading', { level: 1, name: 'Logga in på Kotivalo' }),
    ).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'sv')

    const email = uniqueEmail('ny')
    await signIn(page, email)
    const sent = (await inbox(page.request, email)).at(0)
    expect(sent?.subject).toMatch(/är din inloggningskod för Kotivalo$/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'sv')
    const cookies = await context.cookies()
    expect(cookies.find((c) => c.name === 'kotivalo_locale')?.value).toBe('sv')
  })

  /** Creates an account whose stored language is English. */
  async function englishAccount(browser: Browser): Promise<string> {
    const email = uniqueEmail('english')
    const context = await browser.newContext(ENGLISH)
    await signIn(await context.newPage(), email)
    await context.close()
    return email
  }

  test("Choosing a language changes an existing account's language", async ({
    page,
    browser,
  }) => {
    const email = await englishAccount(browser)

    // The page is in Finnish, and the user picks Suomi all the same.
    await page.goto('/sign-in')
    await waitForHydration(page)
    await page.getByRole('button', { name: 'Kieli: Suomi' }).click()
    await page.getByRole('menuitem', { name: 'Suomi' }).click()
    await signIn(page, email)

    expect((await inbox(page.request, email)).at(-1)?.subject).toMatch(
      /on Kotivalo-kirjautumiskoodisi$/,
    )
    await expect(page.locator('html')).toHaveAttribute('lang', 'fi')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Asunnot' }),
    ).toBeVisible()

    // The account's language is now Finnish, also on another device.
    const other = await browser.newContext(ENGLISH)
    const otherPage = await other.newPage()
    await signIn(otherPage, email)
    await expect(otherPage.locator('html')).toHaveAttribute('lang', 'fi')
    await other.close()
  })

  test("A cookie left on the device does not change the account's language", async ({
    page,
    context,
    browser,
    baseURL,
  }) => {
    const email = await englishAccount(browser)
    await context.addCookies([
      { name: 'kotivalo_locale', value: 'fi', url: baseURL ?? '' },
    ])

    await page.goto('/sign-in')
    await expect(page.locator('html')).toHaveAttribute('lang', 'fi')
    await signIn(page, email)

    expect((await inbox(page.request, email)).at(-1)?.subject).toMatch(
      /is your Kotivalo sign-in code$/,
    )
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Flats' }),
    ).toBeVisible()
  })
})

test.describe('Showing a reference with an unexpected error', () => {
  test('A failed request shows a reference', async ({ page }) => {
    let traceId: string | undefined
    // The server function that sends the code fails.
    await page.route('**/_serverFn/**', async (route) => {
      if (route.request().method() !== 'POST') {
        await route.continue()
        return
      }
      // Playwright types headers as always present; this one may not be.
      const header = route.request().headers().traceparent as string | undefined
      traceId = header?.split('-')[1]
      await route.fulfill({ status: 500, body: 'Internal Server Error' })
    })
    await page.goto('/sign-in')
    await waitForHydration(page)
    await page
      .getByRole('textbox', { name: 'Sähköposti' })
      .fill(uniqueEmail('virhe'))
    await page.getByRole('button', { name: 'Lähetä koodi' }).click()

    const alert = page.getByRole('alert')
    await expect(alert).toContainText('Jokin meni pieleen')
    expect(traceId).toMatch(/^[0-9a-f]{32}$/)
    await expect(alert).toContainText(
      `Virhetunnus: ${String(traceId?.slice(0, 8))}`,
    )
    await expect(
      page.getByRole('heading', { level: 1, name: 'Kirjaudu Kotivaloon' }),
    ).toBeVisible()
  })
})
