// A tenancy's reference number (openspec: rent-invoices, "A tenancy's
// reference number"). Pure: a Finnish creditor reference (a base of digits and
// a check digit with the weights 7-3-1). There is no international RF form:
// the tenant pays a Finnish IBAN with the Finnish reference.

const WEIGHTS = [7, 3, 1]

/** The base's reference: the base with its check digit (weights 7, 3, 1 from the right). */
export function referenceOf(base: string): string {
  if (!/^\d+$/.test(base)) {
    throw new RangeError(`A reference base is digits, got ${base}`)
  }
  let sum = 0
  for (let i = 0; i < base.length; i += 1) {
    const digit = Number(base[base.length - 1 - i])
    sum += digit * WEIGHTS[i % WEIGHTS.length]
  }
  return base + String((10 - (sum % 10)) % 10)
}

/** The remainder of a digit string divided by 97, in chunks that stay safe integers. */
export function mod97(digits: string): number {
  let rest = 0
  for (let i = 0; i < digits.length; i += 7) {
    rest = Number(String(rest) + digits.slice(i, i + 7)) % 97
  }
  return rest
}

/** `482039152` → `4820 39152`: groups of five from the right. */
export function groupReference(reference: string): string {
  const groups: string[] = []
  for (let end = reference.length; end > 0; end -= 5) {
    groups.unshift(reference.slice(Math.max(0, end - 5), end))
  }
  return groups.join(' ')
}
