// Texts the rent increase card and the suggestion share.
import type { IsoDate } from '#/lib/dates'
import { formatMonth } from '#/lib/format'
import { getLocale } from '#/paraglide/runtime.js'

/** A month inside a line, e.g. "joulukuu 2023": English keeps its capital. */
export function monthInLine(month: IsoDate): string {
  const text = formatMonth(Number(month.slice(0, 4)), Number(month.slice(5, 7)))
  return getLocale() === 'en' ? text : text.toLocaleLowerCase()
}
