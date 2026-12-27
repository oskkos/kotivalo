// A phone number of a building contact (openspec: building-info). It becomes
// the `href` of a link that calls it, so what is stored is checked.

const MAX_PHONE_LENGTH = 30
const MIN_DIGITS = 3
const MAX_DIGITS = 20

/**
 * The phone number with the spaces around it dropped, or undefined when it
 * isn't one: 3 to 20 digits, nothing but digits, spaces, hyphens, parentheses
 * and a `+` at the start, at most 30 characters. `112` is a number.
 */
export function parsePhone(text: string): string | undefined {
  // A number copied from a web page often has non-breaking spaces.
  const phone = text.trim().replace(/\p{Zs}/gu, ' ')
  if (phone.length > MAX_PHONE_LENGTH || !/^\+?[\d \-()]+$/.test(phone)) {
    return undefined
  }
  const digits = phone.replace(/\D/g, '').length
  if (digits < MIN_DIGITS || digits > MAX_DIGITS) {
    return undefined
  }
  return phone
}

/** The `tel:` address of a stored phone number: a leading `+` and the digits. */
export function telHref(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  return `tel:${phone.trim().startsWith('+') ? '+' : ''}${digits}`
}
