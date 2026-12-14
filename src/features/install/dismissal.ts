// The day the install card was dismissed on this device, in the browser's
// own storage (spec: "The install card on the flats list"). Nothing goes to
// the server. Storage that can't be read (Safari's private mode may throw)
// counts as not dismissed, and so does a stored value that is not a day, which
// would otherwise throw in the date arithmetic while the flats list renders.
// A failed write is ignored: the card closes for the page's life either way.
import type { IsoDate } from '#/lib/dates'

const KEY = 'kotivalo.installCardDismissed'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export function readDismissal(): IsoDate | undefined {
  try {
    const value = localStorage.getItem(KEY)
    return value !== null && ISO_DATE.test(value) ? value : undefined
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
