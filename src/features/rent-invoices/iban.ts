// A Finnish IBAN for a rent account (openspec: rent-invoices, "Setting a
// tenancy's rent account"). Pure.
import { mod97 } from '#/features/rent-invoices/reference'

export type ParsedIban =
  { ok: true; iban: string } | { ok: false; reason: 'iban_invalid' }

/** Digits for the mod 97 check: the first four characters last, letters as 10–35. */
function checkDigits(iban: string): string {
  return `${iban.slice(4)}${iban.slice(0, 4)}`
    .split('')
    .map((c) => (/\d/.test(c) ? c : String(c.charCodeAt(0) - 55)))
    .join('')
}

/**
 * A Finnish IBAN typed with or without spaces and in either case, as `FI` and
 * 16 digits; anything else, a foreign IBAN included, is `iban_invalid`.
 */
export function parseIban(text: string): ParsedIban {
  const iban = text.replace(/\s+/g, '').toUpperCase()
  if (!/^FI\d{16}$/.test(iban) || mod97(checkDigits(iban)) !== 1) {
    return { ok: false, reason: 'iban_invalid' }
  }
  return { ok: true, iban }
}

/** `FI2112345600000785` → `FI21 1234 5600 0007 85`. */
export function groupIban(iban: string): string {
  return iban.replace(/(.{4})(?=.)/g, '$1 ')
}
