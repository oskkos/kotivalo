// Steps and texts shared by the capture scripts, in the running project's
// language (`fi`, `sv` or `en`; the manifest project is Finnish). A script
// finds a button or a field by the app's own message (`ui('property_save')`),
// never by a text of its own, so one script serves every language. The demo
// project fills in the demo data in English; the pages then show the
// language's forms, so a script that adds data of its own does it with these.
import { expect, test, type Page } from '@playwright/test'
import { waitForHydration } from '../../../e2e/support/sign-in'
import * as messages from '../../../src/paraglide/messages.js'
import { chosenLanguage } from '../../../e2e/support/language'

export type Language = 'fi' | 'sv' | 'en'

/** The running project's language; a demo project is `demo-<language>`. */
export function language(): Language {
  const name = test.info().project.name.replace(/^demo-/, '')
  return name === 'sv' || name === 'en' ? name : 'fi'
}

/**
 * A browser with nothing saved but the project's language, for
 * `test.use({ storageState: signedOut })`.
 */
export async function signedOut(
  // Playwright reads a fixture's needs from this pattern; it needs none.
  // eslint-disable-next-line no-empty-pattern
  {}: object,
  use: (state: ReturnType<typeof chosenLanguage>) => Promise<void>,
): Promise<void> {
  await use(chosenLanguage(language()))
}

type Messages = typeof messages
export type MessageKey = {
  [K in keyof Messages]: Messages[K] extends (...args: never[]) => unknown
    ? K
    : never
}[keyof Messages]
type Params<K extends MessageKey> = Parameters<Messages[K]>[0]

/**
 * The text of the message `key` in the running project's language, from
 * Paraglide's compiled message. A message with variables takes them as
 * `params`.
 */
export function ui<K extends MessageKey>(key: K, params?: Params<K>): string {
  const render = messages[key] as (
    inputs: unknown,
    options: { locale: Language },
  ) => string
  return render(params ?? {}, { locale: language() })
}

/** The message's text as a pattern, for a name that only starts like it. */
export function uiStart<K extends MessageKey>(
  key: K,
  params?: Params<K>,
): RegExp {
  return new RegExp(`^${escapeRegExp(ui(key, params))}`)
}

/** The message's text as a pattern that matches it anywhere. */
export function uiPattern<K extends MessageKey>(
  key: K,
  params?: Params<K>,
): RegExp {
  return new RegExp(escapeRegExp(ui(key, params)))
}

/**
 * The text before the first variable of a message, as a pattern for the start
 * of a name: give every variable the value `@`.
 */
export function uiPrefix<K extends MessageKey>(
  key: K,
  params: Params<K>,
): RegExp {
  return new RegExp(`^${escapeRegExp(ui(key, params).split('@')[0])}`)
}

/** The start of a recorded payment's line, _Maksettu_ and a space. */
export function paidLine(): RegExp {
  return uiPrefix('rent_month_payment_detail', { date: '@', name: '@' })
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** An action on an item, as a button's name: _Muuta: Hoitovastike_. */
export function action(actionKey: MessageKey, itemKey: MessageKey): string {
  return ui('amounts_action_label', {
    action: ui(actionKey),
    item: ui(itemKey),
  })
}

/** A date as the language's forms take it: `d.m.yyyy`, `dd/mm/yyyy` in English. */
export function typedDate(year: number, month: number, day: number): string {
  if (language() === 'en') {
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${pad(day)}/${pad(month)}/${String(year)}`
  }
  return `${String(day)}.${String(month)}.${String(year)}`
}

export interface Flat {
  streetAddress: string
  postcode: string
  city: string
  /** The room count's button: 1 is a studio, 4 is four or more. */
  rooms: 1 | 2 | 3 | 4
  floorArea: string
  /** As typed; `typedDate()` gives it. 1.1.2020 when not given: the field is required. */
  ownedSince?: string
}

const ROOM_BUTTONS = {
  1: 'room_count_1',
  2: 'room_count_2',
  3: 'room_count_3',
  4: 'room_count_4',
} as const

/** Fills in the new flat form, without saving it. */
export async function fillInFlat(page: Page, flat: Flat): Promise<void> {
  await waitForHydration(page)
  await page
    .getByRole('textbox', { name: ui('property_street_address') })
    .fill(flat.streetAddress)
  await page
    .getByRole('textbox', { name: ui('property_postcode') })
    .fill(flat.postcode)
  await page.getByRole('textbox', { name: ui('property_city') }).fill(flat.city)
  await page
    .getByRole('button', { name: ui(ROOM_BUTTONS[flat.rooms]), exact: true })
    .click()
  await page
    .getByRole('textbox', { name: ui('property_floor_area') })
    .fill(flat.floorArea)
  await page
    .getByRole('textbox', { name: ui('property_owned_since') })
    .fill(flat.ownedSince ?? typedDate(2020, 1, 1))
}

/** The ids of the flats on the list, from their cards' links. */
async function listedIds(page: Page): Promise<string[]> {
  const hrefs = await page
    .getByRole('listitem')
    .getByRole('link')
    .evaluateAll((links) => links.map((l) => l.getAttribute('href') ?? ''))
  return hrefs.flatMap(
    (href) => /^\/properties\/([^/]+)$/.exec(href)?.[1] ?? [],
  )
}

/**
 * Adds a flat through the form and returns its id: the one that is new on the
 * list (a local rerun may already have a flat with the same address).
 */
export async function addFlat(page: Page, flat: Flat): Promise<string> {
  await page.goto('/')
  await waitForHydration(page)
  await page
    .getByRole('link', { name: ui('property_add') })
    .first()
    .waitFor()
  await page.getByRole('listitem').first().waitFor()
  const before = await listedIds(page)
  await page.goto('/properties/new')
  await fillInFlat(page, flat)
  await page.getByRole('button', { name: ui('property_save') }).click()
  // Saving lands on the new flat's page; the list is where the id is read.
  await expect(page).toHaveURL(/\/properties\/(?!new$)[^/]+$/)
  await page.goto('/')
  await waitForHydration(page)
  let added: string | undefined
  await expect
    .poll(async () => {
      added = (await listedIds(page)).find((id) => !before.includes(id))
      return added
    })
    .toBeDefined()
  return added ?? ''
}

/** The id of a flat on the list, from its card's link. */
export async function flatId(
  page: Page,
  streetAddress: string,
): Promise<string> {
  const href = await page
    .getByRole('listitem')
    .filter({ hasText: streetAddress })
    .getByRole('link')
    .first()
    .getAttribute('href')
  const id = /\/properties\/([^/]+)$/.exec(href ?? '')?.[1]
  if (id === undefined) {
    throw new Error(`No link on the card of ${streetAddress}`)
  }
  return id
}

/** The id of a demo flat, found on the flats list. */
export async function demoFlatId(
  page: Page,
  streetAddress: string,
): Promise<string> {
  await page.goto('/')
  await waitForHydration(page)
  return flatId(page, streetAddress)
}

/** The current tenancy's id, from the Tenancy page's edit link. */
export async function currentTenancyId(
  page: Page,
  propertyId: string,
): Promise<string> {
  await page.goto(`/properties/${propertyId}/tenancy`)
  await waitForHydration(page)
  const href = await page
    .getByRole('link', { name: ui('tenancy_edit_label') })
    .first()
    .getAttribute('href')
  const id = /\/tenancy\/([^/]+)\/edit/.exec(href ?? '')?.[1]
  if (id === undefined) {
    throw new Error('No current tenancy')
  }
  return id
}

const LANGUAGE_NAMES = {
  fi: 'language_fi',
  sv: 'language_sv',
  en: 'language_en',
} as const

/** Switches a signed-in account of the script's own to the project's language. */
export async function toLanguage(page: Page) {
  await page.goto('/account')
  await waitForHydration(page)
  await page
    .getByRole('group', { name: /^(Language|Kieli|Språk)$/ })
    .getByRole('button', { name: ui(LANGUAGE_NAMES[language()]) })
    .click()
  await expect(
    page.getByRole('heading', { level: 1, name: ui('account_title') }),
  ).toBeVisible()
}
