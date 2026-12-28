import { expect, test } from '@playwright/test'
import { kuusikuja } from './support/flats'
import { ownerWithFlat } from './support/sharing'
import { waitForHydration } from './support/sign-in'
import { summaryCard } from './support/year-summary'
import {
  answerCard,
  ask,
  askButton,
  FRIDGE,
  openTaxHelp,
  questionAs,
  questionField,
  readyQuestion,
  signedInUser,
  useLanguage,
} from './support/tax-help'

// The browser's language is English, so the app is in English unless a test
// switches the account. The capture AI answers (AI_PROVIDER `capture`);
// `questionAs` picks its answer.

const GUIDANCE = 'www.vero.fi'

test.describe('The tax help card on the Taxes page', () => {
  test('Opening the tax help from Taxes', async ({ page }) => {
    await ownerWithFlat(page)
    await page.goto('/year-summary')
    await waitForHydration(page)
    const card = page.getByRole('link', { name: /Ask about taxes/ })
    const flat = summaryCard(page, kuusikuja.streetAddress)

    await expect(card).toBeVisible()
    const cardBox = await card.boundingBox()
    const flatBox = await flat.boundingBox()
    expect(cardBox?.y).toBeLessThan(flatBox?.y ?? 0)
    await card.click()

    await expect(page).toHaveURL(/\/year-summary\/ask$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Ask about taxes' }),
    ).toBeVisible()
  })

  test('The card without flats', async ({ page }) => {
    await signedInUser(page, { plus: false })
    await page.goto('/year-summary')
    await waitForHydration(page)

    const card = page.getByRole('link', { name: /Ask about taxes/ })
    await expect(card).toBeVisible()
    const empty = page.getByRole('heading', { name: /No ownership share in/ })
    await expect(empty).toBeVisible()
    const cardBox = await card.boundingBox()
    const emptyBox = await empty.boundingBox()
    expect(cardBox?.y).toBeLessThan(emptyBox?.y ?? 0)
  })
})

test.describe('The tax help page', () => {
  test('The page names its sources', async ({ page }) => {
    await signedInUser(page, { plus: false })

    await openTaxHelp(page)

    await expect(
      page.getByRole('heading', { level: 1, name: 'Ask about taxes' }),
    ).toBeVisible()
    for (const name of [
      'Vuokratulojen verotus',
      '7H-lomakkeen täyttöohje',
      'Asunnon vuokraaminen alihintaan',
      'Vuokratulot',
    ]) {
      await expect(page.getByRole('link', { name })).toHaveAttribute(
        'href',
        new RegExp(GUIDANCE.replace('.', '\\.')),
      )
    }
    await expect(
      page.getByText(/The guidance was read on \d{2}\/\d{2}\/\d{4}/),
    ).toBeVisible()
    await expect(page.getByText("The answers aren't tax advice.")).toBeVisible()
  })

  test('The tax help needs a signed-in user', async ({ page }) => {
    await page.goto('/year-summary/ask')

    await expect(page).toHaveURL(/\/sign-in/)
  })

  test('The page opens from Taxes with its back button', async ({ page }) => {
    await signedInUser(page, { plus: false })
    await openTaxHelp(page)

    await page.getByRole('link', { name: 'Back to the taxes page' }).click()

    await expect(page).toHaveURL(/\/year-summary/)
  })
})

test.describe('Ready tax questions', () => {
  test('A free user opens a ready question', async ({ page }) => {
    await signedInUser(page, { plus: false })
    await useLanguage(page, 'Suomi')
    await openTaxHelp(page)
    const question = readyQuestion(page, /^Ostin vuokra-asuntoon jääkaapin/)
    await expect(question).toHaveAttribute('aria-expanded', 'false')
    const calls: string[] = []
    page.on('request', (request) => {
      if (
        request.method() === 'POST' &&
        request.url().includes('/_serverFn/')
      ) {
        calls.push(request.url())
      }
    })

    await question.click()

    await expect(question).toHaveAttribute('aria-expanded', 'true')
    const answer = page.getByRole('region', {
      name: /^Ostin vuokra-asuntoon jääkaapin/,
    })
    await expect(answer).toContainText('enintään 1 200 euroa')
    await expect(answer).toContainText('enintään 25 prosenttia')
    await expect(
      answer.getByRole('link', {
        name: '3.5 Kalusteet ja kodinkoneet (vero.fi)',
      }),
    ).toHaveAttribute('href', /vero\.fi\/.*#3\.5-kalusteet/)
    expect(calls).toEqual([])
  })

  test('A ready question opens and closes, and the others stay shut', async ({
    page,
  }) => {
    await signedInUser(page, { plus: false })
    await openTaxHelp(page)
    const buttons = page.getByRole('button', { expanded: false })
    const shut = await buttons.count()

    await readyQuestion(page, /^I bought a fridge or a washing machine/).click()
    await expect(page.getByRole('button', { expanded: true })).toHaveCount(1)
    await readyQuestion(page, /^I bought a fridge or a washing machine/).click()

    await expect(buttons).toHaveCount(shut)
  })

  test('Every ready question has an answer in Swedish', async ({ page }) => {
    await signedInUser(page, { plus: false })
    await useLanguage(page, 'Svenska')
    await openTaxHelp(page)

    await expect(
      page.getByRole('heading', { level: 2, name: 'Färdiga frågor' }),
    ).toBeVisible()
    await expect(page.getByRole('button', { expanded: false })).toHaveCount(12)
  })
})

test.describe('Tax questions come with Kotivalo Plus', () => {
  test('A free user sees the Plus line instead of the form', async ({
    page,
  }) => {
    await signedInUser(page, { plus: false })

    await openTaxHelp(page)

    await expect(
      page.getByText(
        'Asking your own questions comes with Kotivalo Plus. The ready questions are open to everyone.',
      ),
    ).toBeVisible()
    await expect(questionField(page)).toHaveCount(0)
    await expect(page.getByRole('button', { expanded: false })).toHaveCount(12)
  })
})

test.describe('Asking a tax question', () => {
  test('Asking and getting an answer', async ({ page }) => {
    await signedInUser(page, { plus: true })
    await openTaxHelp(page)
    await expect(
      page.getByText(
        "The question is sent to Mistral AI in the EU or the EEA and isn't stored. Don't write names or personal identity codes in it.",
      ),
    ).toBeVisible()

    await ask(page, FRIDGE)

    await expect(answerCard(page)).toBeVisible()
    await expect(answerCard(page)).toContainText(FRIDGE)
    await expect(answerCard(page)).toContainText(
      'Jääkaapin hankintameno voidaan vähentää kerralla',
    )
    await expect(
      answerCard(page).getByRole('heading', { name: 'Answer' }),
    ).toBeFocused()
  })

  test('While the answer is made the page says so', async ({ page }) => {
    await signedInUser(page, { plus: true })
    await openTaxHelp(page)
    await questionAs(page, 'slow')

    await ask(page, FRIDGE)

    await expect(page.getByRole('status')).toHaveText(
      "Reading the Tax Administration's guidance… This can take a minute.",
    )
    await expect(questionField(page)).toBeDisabled()
    await expect(askButton(page)).toBeDisabled()
    const outline = () =>
      questionField(page).evaluate((input) => {
        const style = getComputedStyle(
          input.parentElement?.querySelector('fieldset') ?? input,
        )
        // The accent colour as the browser resolves it, to compare with.
        const probe = document.createElement('i')
        probe.style.color = 'var(--mui-palette-accent-main)'
        document.body.appendChild(probe)
        const accent = getComputedStyle(probe).color
        probe.remove()
        return {
          moves: style.animationName !== 'none',
          accent: style.borderTopColor === accent,
        }
      })
    expect(await outline()).toMatchObject({ moves: true })
    await page.emulateMedia({ reducedMotion: 'reduce' })
    expect(await outline()).toEqual({ moves: false, accent: true })
    await expect(answerCard(page)).toBeVisible()
    await expect(page.getByRole('status')).toHaveText('')
    await expect(questionField(page)).toBeEnabled()
  })

  test('A question too short', async ({ page }) => {
    await signedInUser(page, { plus: true })
    await openTaxHelp(page)
    const calls: string[] = []
    page.on('request', (request) => {
      if (
        request.method() === 'POST' &&
        request.url().includes('/_serverFn/')
      ) {
        calls.push(request.url())
      }
    })

    await ask(page, 'Vero?')

    await expect(
      page.getByText('The question must be at least 10 characters.'),
    ).toBeVisible()
    await expect(questionField(page)).toHaveAttribute('aria-invalid', 'true')
    expect(calls).toEqual([])
  })

  test('A new answer replaces the previous one', async ({ page }) => {
    await signedInUser(page, { plus: true })
    await openTaxHelp(page)
    await ask(page, FRIDGE)
    await expect(answerCard(page)).toContainText(FRIDGE)

    await ask(page, 'Voinko vähentää pesukoneen kerralla vuosikuluna?')

    await expect(answerCard(page)).toHaveCount(1)
    await expect(answerCard(page)).toContainText('pesukoneen')
    await expect(answerCard(page)).not.toContainText('900')
  })

  test('A question is not kept', async ({ page }) => {
    await signedInUser(page, { plus: true })
    await openTaxHelp(page)
    await ask(page, FRIDGE)
    await expect(answerCard(page)).toBeVisible()

    await page.getByRole('link', { name: 'Back to the taxes page' }).click()
    await expect(page).toHaveURL(/\/year-summary/)
    await page.goto('/year-summary/ask')
    await waitForHydration(page)

    await expect(questionField(page)).toHaveValue('')
    await expect(answerCard(page)).toHaveCount(0)
  })
})

test.describe('What an answer shows', () => {
  test('An answer with its quote and link', async ({ page }) => {
    await signedInUser(page, { plus: true })
    await openTaxHelp(page)

    await ask(page, FRIDGE)

    const card = answerCard(page)
    await expect(
      card.getByRole('heading', { name: 'From the guidance' }),
    ).toBeVisible()
    const quote = card.locator('blockquote[lang="fi"]').first()
    await expect(quote).toContainText('1 200 euroa')
    await expect(
      card
        .getByRole('link', { name: '3.5 Kalusteet ja kodinkoneet (vero.fi)' })
        .first(),
    ).toHaveAttribute('href', /www\.vero\.fi\/.*#3\.5-kalusteet-ja-kodinkoneet/)
    await expect(
      card.getByText(
        "The answer was made by AI from the Tax Administration's guidance. It isn't tax advice. Check the answer in the guidance.",
      ),
    ).toBeVisible()
    // The page is in English, which the quotes aren't.
    await expect(
      card.getByText("The quotes are from the guidance's Finnish text."),
    ).toBeVisible()
  })

  test('The quotes in Swedish', async ({ page }) => {
    await signedInUser(page, { plus: true })
    await useLanguage(page, 'Svenska')
    await openTaxHelp(page)

    await page
      .getByRole('textbox', { name: 'Fråga med egna ord' })
      .fill('Kan jag dra av en kyl på 900 euro på en gång?')
    await page.getByRole('button', { name: 'Fråga', exact: true }).click()

    const card = page.getByRole('region', { name: 'Svar' })
    await expect(
      card.getByText('Citaten är ur anvisningens finskspråkiga text.'),
    ).toBeVisible()
    await expect(card.locator('blockquote[lang="fi"]').first()).toBeVisible()
  })

  test('Markup in an answer is plain text', async ({ page }) => {
    await signedInUser(page, { plus: true })
    await openTaxHelp(page)
    await questionAs(page, 'markup')

    await ask(page, FRIDGE)

    const card = answerCard(page)
    await expect(card).toContainText('**Kyllä**, <b>kerralla</b> [lue lisää]')
    await expect(card.locator('b, strong, img')).toHaveCount(0)
    await expect(card.getByRole('link', { name: 'lue lisää' })).toHaveCount(0)
  })
})

test.describe('When there is no answer', () => {
  test('The guidance has no answer', async ({ page }) => {
    await signedInUser(page, { plus: true })
    await openTaxHelp(page)
    await questionAs(page, 'not_found')

    await ask(page, 'Kuinka paljon saan korottaa vuokraa kesken sopimuksen?')

    const card = answerCard(page)
    await expect(
      card.getByRole('heading', {
        name: 'No answer was found in the guidance',
      }),
    ).toBeVisible()
    await expect(card.locator('blockquote')).toHaveCount(0)
    await expect(
      card.getByRole('link', {
        name: "Read the Tax Administration's guidance",
      }),
    ).toHaveAttribute('href', new RegExp(GUIDANCE.replace('.', '\\.')))
  })

  test('A question about a holiday home', async ({ page }) => {
    await signedInUser(page, { plus: true })
    await openTaxHelp(page)
    await questionAs(page, 'outside')

    await ask(
      page,
      'Vuokraan kesämökkiäni viikoittain. Mitä kuluja voin vähentää?',
    )

    const card = answerCard(page)
    await expect(
      card.getByRole('heading', {
        name: 'Kotivalo answers only questions on letting a flat in a housing company',
      }),
    ).toBeVisible()
    await expect(
      card.getByRole('link', {
        name: "Read the Tax Administration's guidance",
      }),
    ).toBeVisible()
  })

  test('A question that is not about tax', async ({ page }) => {
    await signedInUser(page, { plus: true })
    await openTaxHelp(page)
    await questionAs(page, 'not_tax')

    await ask(page, 'Mikä on vuokranantajan irtisanomisaika?')

    await expect(
      answerCard(page).getByRole('heading', {
        name: "Your question isn't about the taxation of rental income",
      }),
    ).toBeVisible()
    await expect(
      answerCard(page).getByText(
        'Kotivalo answers only questions on the taxation of rental income.',
      ),
    ).toBeVisible()
  })
})

test.describe('The daily limit of tax questions', () => {
  test('The limit on the page', async ({ page }) => {
    await signedInUser(page, { plus: true })
    await openTaxHelp(page)
    for (let n = 0; n < 10; n += 1) {
      await ask(page, `${FRIDGE} Kerta ${String(n + 1)}.`)
      await expect(answerCard(page)).toContainText(`Kerta ${String(n + 1)}.`)
    }

    await ask(page, 'Yksitoista kysymystä päivässä on liikaa.')

    await expect(
      page.getByRole('alert').getByText("Today's questions are used up"),
    ).toBeVisible()
    await expect(
      page.getByText(
        /You can ask more questions (today|tomorrow) from \d+\.\d{2}\./,
      ),
    ).toBeVisible()
    await expect(questionField(page)).toHaveValue(
      'Yksitoista kysymystä päivässä on liikaa.',
    )
    await expect(page.getByRole('button', { expanded: false })).toHaveCount(12)
    // The ready questions still open.
    await readyQuestion(page, /^I bought a fridge or a washing machine/).click()
    await expect(page.getByRole('button', { expanded: true })).toHaveCount(1)
  })
})

test.describe('When a tax question fails', () => {
  test('The provider fails', async ({ page }) => {
    await signedInUser(page, { plus: true })
    await openTaxHelp(page)
    await questionAs(page, 'fail')

    await ask(page, FRIDGE)

    await expect(
      page
        .getByRole('alert')
        .getByText("The question couldn't be answered now"),
    ).toBeVisible()
    await expect(questionField(page)).toHaveValue(FRIDGE)
    await expect(askButton(page)).toBeEnabled()
    await expect(page.getByRole('button', { expanded: false })).toHaveCount(12)
  })
})
