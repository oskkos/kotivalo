// The tax help from Playwright (openspec: tax-help). The capture AI answers
// with fixed answers, and the request header `x-test-question` picks which; it
// is honoured only by the capture, never by Mistral. The app is in English (the
// browser's language) unless a test switches the account's language.
import { expect, type Locator, type Page } from '@playwright/test'
import { setPlus } from './plus'
import { signIn, uniqueEmail, waitForHydration } from './sign-in'

/** What the capture answers (src/server/platform/ai.server.ts, `QUESTION_ANSWERS`). */
export type QuestionAnswer =
  | 'answered'
  | 'not_found'
  | 'outside'
  | 'not_tax'
  | 'markup'
  | 'fail'
  | 'cut_off'
  | 'slow'

/** The question the capture's default answer is about. */
export const FRIDGE = 'Voinko vähentää 900 euron jääkaapin kerralla?'

/**
 * Makes every request of the page ask for the answer. Call it before the
 * question is sent; it can be called again to change the answer.
 */
export async function questionAs(page: Page, answer: QuestionAnswer) {
  await page.setExtraHTTPHeaders({ 'x-test-question': answer })
}

/** Signs in a new user named Annika, with or without Kotivalo Plus. */
export async function signedInUser(
  page: Page,
  { plus }: { plus: boolean },
): Promise<string> {
  const email = uniqueEmail(plus ? 'kysyja' : 'lukija')
  await signIn(page, email, 'Annika')
  if (plus) {
    await setPlus(page.request, email)
  }
  return email
}

/** Switches the signed-in account to Swedish or Finnish. */
export async function useLanguage(page: Page, language: 'Suomi' | 'Svenska') {
  await page.goto('/account')
  await waitForHydration(page)
  await page
    .getByRole('group', { name: 'Language' })
    .getByRole('button', { name: language })
    .click()
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: language === 'Suomi' ? 'Tili' : 'Konto',
    }),
  ).toBeVisible()
  await waitForHydration(page)
}

/** Opens the tax help page in whatever language the account has. */
export async function openTaxHelp(page: Page) {
  await page.goto('/year-summary/ask')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await waitForHydration(page)
}

/** The question field of a user with Plus (English). */
export const questionField = (page: Page) =>
  page.getByRole('textbox', { name: 'Ask in your own words' })

export const askButton = (page: Page) =>
  page.getByRole('button', { name: 'Ask', exact: true })

/** The answer card: the question, the answer and its quotes, or why there is none. */
export const answerCard = (page: Page): Locator =>
  page.getByRole('region', { name: 'Answer' })

/** Writes a question and sends it. */
export async function ask(page: Page, question: string) {
  await questionField(page).fill(question)
  await askButton(page).click()
}

/** The ready question's button, found by the start of its question. */
export const readyQuestion = (page: Page, name: string | RegExp): Locator =>
  page.getByRole('button', { name })
