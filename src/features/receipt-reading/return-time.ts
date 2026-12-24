// When a user's readings come back, as the card says it (openspec:
// receipt-reading, "When a receipt can't be read"). The allowance's window
// starts at the user's first page and lasts 24 hours, so it doesn't end at
// midnight: a bare "tomorrow" would mislead, and the time is told with it.
import { isoDateInFinland } from '#/lib/dates'

export interface ReturnTime {
  /** The day in Finland: today, or tomorrow when the window ends after midnight. */
  day: 'today' | 'tomorrow'
  /** The time in Finland as Finns write it: `8.00`, `15.30`. */
  time: string
}

/** `availableAt` is the end of the window as an instant; `now` is when it was told. */
export function returnTime(availableAt: Date, now: Date): ReturnTime {
  const [hour = '', minute = ''] = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Helsinki',
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(availableAt)
    .split(':')
  return {
    day:
      isoDateInFinland(availableAt) > isoDateInFinland(now)
        ? 'tomorrow'
        : 'today',
    time: `${String(Number(hour))}.${minute}`,
  }
}
