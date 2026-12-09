/** How long a flat's changes are kept and shown (openspec: change-history). */
export const CHANGE_HISTORY_DAYS = 90

/** The earliest moment a change is shown from, as of `now`. */
export function historySince(now: Date): Date {
  return new Date(now.getTime() - CHANGE_HISTORY_DAYS * 24 * 60 * 60 * 1000)
}
