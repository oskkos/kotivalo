// Why a reading wasn't made. These are the feature's own reasons, shown in the
// receipt card as a status line and never as a field error or an alert,
// because none of them stops the entry from being saved (openspec:
// receipt-reading, design decision 6). Pure, for the server and the browser.

export const READING_REFUSALS = [
  // The provider failed, the cap of all users is used up or AI is off.
  'reading_unavailable',
  // The user's own allowance is used up.
  'reading_limit_reached',
  // The file is over `MAX_READING_BYTES`.
  'reading_file_too_large',
  // No Plus covers the flat, or the user has turned reading off.
  'reading_not_available',
] as const

export type ReadingRefusal = (typeof READING_REFUSALS)[number]
