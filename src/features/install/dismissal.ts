// The day the install card was dismissed on this device, in the browser's
// own storage (spec: "The install card on the flats list"). Nothing goes to
// the server. Storage that can't be read (Safari's private mode may throw)
// counts as not dismissed, and a failed write is ignored: the card closes for
// the page's life either way.
import type { IsoDate } from '#/lib/dates'

const KEY = 'kotivalo.installCardDismissed'

export function readDismissal(): IsoDate | undefined {
  try {
    return localStorage.getItem(KEY) ?? undefined
  } catch {
    return undefined
  }
}

export function storeDismissal(today: IsoDate): void {
  try {
    localStorage.setItem(KEY, today)
  } catch {
    // The card stays closed until the page is left.
  }
}
