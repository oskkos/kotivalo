// What is new (openspec: whats-new). The test hook sets what an account has
// seen (platform/test-inbox.server.ts); a new account has seen everything.
import { readFileSync } from 'node:fs'
import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { ENTRIES, type Entry } from '../../src/features/whats-new/entries'
import type { Language } from './language'
import { waitForHydration } from './sign-in'

/** The back button's name on the page, in English. */
export const BACK = 'Back to account'

/** Sets the newest entry `email` has seen; without `seen`, none. */
export async function setNewsSeen(
  request: APIRequestContext,
  email: string,
  seen?: string,
): Promise<void> {
  const query = new URLSearchParams(seen ? { email, seen } : { email })
  const response = await request.post(`/api/test/whats-new?${query}`)
  expect(response.status()).toBe(204)
}

export async function openWhatsNew(page: Page): Promise<void> {
  await page.goto('/account/whats-new')
  await waitForHydration(page)
}

/** A link's name with the dot: the label, a comma and the word for new. */
export function newsName(label: string, word: string): RegExp {
  return new RegExp(`^${label}\\s*, ${word}$`)
}

/** The app's entries, newest first: a test picks one by what it needs. */
export const NEWS: readonly Entry[] = ENTRIES

/** The newest entry that `matches`; the test needs one in the list. */
export function newestNews<T extends Entry>(
  matches: (entry: Entry) => entry is T,
): T {
  const found = NEWS.find(matches)
  if (found === undefined) {
    throw new Error('No such entry in ENTRIES')
  }
  return found
}

/** An entry's title or text, from the messages. */
export function newsText(
  entry: Entry,
  part: 'title' | 'text',
  language: Language,
): string {
  const messages = JSON.parse(
    readFileSync(
      new URL(`../../messages/${language}.json`, import.meta.url),
      'utf8',
    ),
  ) as Record<string, string>
  return messages[`whats_new_${entry.id.replaceAll('-', '_')}_${part}`]
}
