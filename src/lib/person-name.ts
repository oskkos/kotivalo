import * as m from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'

/**
 * Another person's name for display. A deleted account has no name (`null`
 * from the repositories), and shows as "Poistettu käyttäjä" in the viewer's
 * language. The PDF and the data export render in a language of their own
 * and pass it as `locale`.
 */
export function personName(
  name: string | null,
  options?: { locale?: Locale },
): string {
  return name ?? m.deleted_user({}, options)
}
