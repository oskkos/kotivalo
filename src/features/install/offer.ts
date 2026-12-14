// What each place offers on a device, in one function so the matrix is tested
// in one table and the components only render it (design: "What each offer
// shows").
import { addDays, type IsoDate } from '#/lib/dates'
import type { InstallState } from '#/lib/install'

export type OfferPlace = 'sign-in' | 'flats' | 'account' | 'push-note'

export type Offer =
  | { kind: 'none' }
  /** The browser's install dialog. */
  | { kind: 'prompt' }
  /** The instructions dialog (iPhone and iPad). */
  | { kind: 'instructions' }
  /** The QR code, to continue on the phone; `prompt` also has a button. */
  | { kind: 'qr'; prompt: boolean }
  /** An Android browser without the dialog: look in the browser's menu. */
  | { kind: 'menu-hint' }
  /** The account page, when Kotivalo runs installed. */
  | { kind: 'installed' }

const NONE: Offer = { kind: 'none' }

export function offerFor(state: InstallState, place: OfferPlace): Offer {
  if (state.installed) {
    return place === 'account' ? { kind: 'installed' } : NONE
  }
  switch (state.platform) {
    case 'ios':
      return { kind: 'instructions' }
    case 'android':
      if (state.canPrompt) {
        return place === 'push-note' ? NONE : { kind: 'prompt' }
      }
      return place === 'account' ? { kind: 'menu-hint' } : NONE
    case 'computer':
      return place === 'flats' || place === 'account'
        ? { kind: 'qr', prompt: place === 'account' && state.canPrompt }
        : NONE
  }
}

/** The days a dismissed install card stays hidden. */
export const DISMISSAL_DAYS = 28

/** True from 28 days after the day the card was dismissed. */
export function dismissalOver(
  dismissedIso: IsoDate,
  todayIso: IsoDate,
): boolean {
  return todayIso >= addDays(dismissedIso, DISMISSAL_DAYS)
}
