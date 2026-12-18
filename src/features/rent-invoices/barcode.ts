// The virtual barcode (version 4) and the bank barcode of a rent invoice
// (openspec: rent-invoices, "The virtual barcode and the bank barcode on a
// rent invoice"). Layout from Finance Finland's Pankkiviivakoodi-opas 5.3 (see
// the change's design, decision 3). Pure.
import type { IsoDate } from '#/lib/dates'

/** The most a barcode can carry: 999 999,99 €. */
export const MAX_BARCODE_CENTS = 99_999_999

export interface VirtualBarcodeInput {
  /** `FI` and 16 digits. */
  iban: string
  cents: number
  /** The national reference, digits. */
  reference: string
  /** Null writes `000000`: the payer's bank sets the dates of a recurring payment. */
  dueDate: IsoDate | null
}

/** `2027-02-05` → `270205`. */
function yymmdd(date: IsoDate): string {
  const [year, month, day] = date.split('-')
  return `${year.slice(2)}${month}${day}`
}

/** The 54 digits of the version 4 virtual barcode; null when there is nothing to scan. */
export function virtualBarcode({
  iban,
  cents,
  reference,
  dueDate,
}: VirtualBarcodeInput): string | null {
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_BARCODE_CENTS) {
    return null
  }
  const euros = String(Math.floor(cents / 100)).padStart(6, '0')
  const rest = String(cents % 100).padStart(2, '0')
  return [
    '4',
    iban.slice(2),
    euros,
    rest,
    '000',
    reference.padStart(20, '0'),
    dueDate === null ? '000000' : yymmdd(dueDate),
  ].join('')
}

// Code 128's patterns: the widths of the bars and spaces in modules, a bar
// first, for the values 0–105 (105 is the start character C).
const PATTERNS = [
  '212222',
  '222122',
  '222221',
  '121223',
  '121322',
  '131222',
  '122213',
  '122312',
  '132212',
  '221213',
  '221312',
  '231212',
  '112232',
  '122132',
  '122231',
  '113222',
  '123122',
  '123221',
  '223211',
  '221132',
  '221231',
  '213212',
  '223112',
  '312131',
  '311222',
  '321122',
  '321221',
  '312212',
  '322112',
  '322211',
  '212123',
  '212321',
  '232121',
  '111323',
  '131123',
  '131321',
  '112313',
  '132113',
  '132311',
  '211313',
  '231113',
  '231311',
  '112133',
  '112331',
  '132131',
  '113123',
  '113321',
  '133121',
  '313121',
  '211331',
  '231131',
  '213113',
  '213311',
  '213131',
  '311123',
  '311321',
  '331121',
  '312113',
  '312311',
  '332111',
  '314111',
  '221411',
  '431111',
  '111224',
  '111422',
  '121124',
  '121421',
  '141122',
  '141221',
  '112214',
  '112412',
  '122114',
  '122411',
  '142112',
  '142211',
  '241211',
  '221114',
  '413111',
  '241112',
  '134111',
  '111242',
  '121142',
  '121241',
  '114212',
  '124112',
  '124211',
  '411212',
  '421112',
  '421211',
  '212141',
  '214121',
  '412121',
  '111143',
  '111341',
  '131141',
  '114113',
  '114311',
  '411113',
  '411311',
  '113141',
  '114131',
  '311141',
  '411131',
  '211412',
  '211214',
  '211232',
] as const
const START_C = 105
const STOP = '2331112'

/** The widths, in modules, of Code 128's patterns, exported for the tests. */
export const CODE128_PATTERNS: readonly string[] = [...PATTERNS, STOP]

/** The symbol's values: the start character, the digit pairs and the check character. */
export function code128cValues(digits: string): number[] {
  if (!/^\d+$/.test(digits) || digits.length % 2 !== 0) {
    throw new RangeError('Code 128C encodes an even number of digits')
  }
  const pairs: number[] = []
  for (let i = 0; i < digits.length; i += 2) {
    pairs.push(Number(digits.slice(i, i + 2)))
  }
  // The start character and the first pair both have the weight 1.
  const sum =
    START_C +
    pairs.reduce((total, value, index) => total + value * (index + 1), 0)
  return [START_C, ...pairs, sum % 103]
}

/**
 * The widths of the bars and spaces of a Code 128C symbol in modules, a bar
 * first: the start character, the digit pairs, the check character and the
 * stop character. The quiet zones are not included.
 */
export function code128c(digits: string): number[] {
  const patterns = [
    ...code128cValues(digits).map((value) => PATTERNS[value]),
    STOP,
  ]
  return patterns.join('').split('').map(Number)
}
