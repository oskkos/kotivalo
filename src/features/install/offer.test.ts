import { describe, expect, it } from 'vitest'
import type { InstallState } from '#/lib/install'
import { DISMISSED_FOR_GOOD } from '../../../docs/guide/capture/install-card'
import { dismissalOver, offerFor, type Offer, type OfferPlace } from './offer'

function state(
  platform: InstallState['platform'],
  options: Partial<InstallState> = {},
): InstallState {
  return {
    installed: false,
    platform,
    inAppBrowser: false,
    canPrompt: false,
    ...options,
  }
}

const NONE: Offer = { kind: 'none' }
const PROMPT: Offer = { kind: 'prompt' }
const HOW: Offer = { kind: 'instructions' }

describe('What each place offers', () => {
  const places: OfferPlace[] = ['sign-in', 'flats', 'account', 'push-note']
  it.each([
    [
      'installed',
      state('android', { installed: true, canPrompt: true }),
      [NONE, NONE, { kind: 'installed' }, NONE],
    ],
    ['iOS', state('ios'), [HOW, HOW, HOW, HOW]],
    [
      'Android with the dialog',
      state('android', { canPrompt: true }),
      [PROMPT, PROMPT, PROMPT, NONE],
    ],
    [
      'Android without it',
      state('android'),
      [NONE, NONE, { kind: 'menu-hint' }, NONE],
    ],
    [
      'a computer',
      state('computer'),
      [
        NONE,
        { kind: 'qr', prompt: false },
        { kind: 'qr', prompt: false },
        NONE,
      ],
    ],
    [
      'a computer with the dialog',
      state('computer', { canPrompt: true }),
      [NONE, { kind: 'qr', prompt: false }, { kind: 'qr', prompt: true }, NONE],
    ],
  ] as const)('%s', (_name, device, expected) => {
    expect(places.map((place) => offerFor(device, place))).toEqual(expected)
  })
})

describe('The install card on the flats list', () => {
  it('The card comes back after 28 days', () => {
    expect(dismissalOver('2026-12-14', '2026-12-14')).toBe(false)
    expect(dismissalOver('2026-12-14', '2027-01-10')).toBe(false)
    expect(dismissalOver('2026-12-14', '2027-01-11')).toBe(true)
    expect(dismissalOver('2026-12-14', '2027-03-01')).toBe(true)
  })

  it("keeps the guide's demo accounts' card dismissed", () => {
    expect(dismissalOver(DISMISSED_FOR_GOOD, '2026-12-14')).toBe(false)
    expect(dismissalOver(DISMISSED_FOR_GOOD, '2100-01-01')).toBe(false)
  })
})
