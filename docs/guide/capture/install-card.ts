// Keeps the flats list's install card out of the guide's and the manifest's
// shots (add-install-offer, design decision 9): every capture runs as a
// computer by its user agent, so a list with a flat would show the QR card.
// The demo accounts' saved browser states remember it as dismissed; only the
// install page's capture (asenna-kotivalo.capture.ts) clears it.
import { readFileSync, writeFileSync } from 'node:fs'

export const INSTALL_CARD_KEY = 'kotivalo.installCardDismissed'

/**
 * A dismissal day far enough ahead that the card stays hidden. Its 28 days
 * later must still be a four-digit year: past 9999 `toISOString()` writes
 * `+010000-…`, which every real date sorts after.
 */
export const DISMISSED_FOR_GOOD = '9000-01-01'

interface StorageState {
  cookies: unknown[]
  origins: { origin: string; localStorage: { name: string; value: string }[] }[]
}

/** Writes a dismissal that never runs out into a saved storage state. */
export function dismissInstallCardIn(path: string, origin: string): void {
  const state = JSON.parse(readFileSync(path, 'utf8')) as StorageState
  let entry = state.origins.find((o) => o.origin === origin)
  if (entry === undefined) {
    entry = { origin, localStorage: [] }
    state.origins.push(entry)
  }
  entry.localStorage = [
    ...entry.localStorage.filter((item) => item.name !== INSTALL_CARD_KEY),
    { name: INSTALL_CARD_KEY, value: DISMISSED_FOR_GOOD },
  ]
  writeFileSync(path, JSON.stringify(state, null, 2))
}
