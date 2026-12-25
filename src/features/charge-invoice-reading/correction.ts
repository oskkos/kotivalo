// The correction page's form (openspec: charge-invoice-reading, "Correcting a
// charge invoice's reading"): what each line may be set to, the values the
// form starts with, and the input the server function gets back. Pure.
import { typedAmount } from '#/features/recurring-amounts/schemas'
import { formatAmountInput } from '#/lib/format'
import { chargeName } from '#/lib/charge-labels'
import { m } from '#/paraglide/messages.js'
import type { LineResolution } from './match'
import type { ChargeLabels } from './labels'
import type { SaveCorrectionsFields } from './schemas'
import type { LineType, StoredReading } from './stored-reading'
import { isNewCharge, type ResolvedLine } from './suggest'

export const NEW = 'new'
export const SKIP = 'skip'
/** Nothing chosen: the automatic match stays. */
export const UNCHOSEN = ''

export interface CorrectionOption {
  value: string
  label: string
}

/** The usage charge kind a line type is compared with. */
const usageKind = (type: LineType) =>
  type === 'telecom' || type === 'other' ? 'other' : type

/**
 * What a line may be set to, or undefined for a line with no choice: a
 * project fee and an extra maintenance charge are only mentioned. The options
 * are the flat's charges that fit the type, a new one, and leaving it out.
 */
export function optionsFor(
  type: LineType,
  labels: ChargeLabels,
): CorrectionOption[] | undefined {
  if (type === 'project' || type === 'extra_maintenance') {
    return undefined
  }
  const leaveOut = { value: SKIP, label: m.charge_invoice_fix_option_skip() }
  if (type === 'maintenance') {
    return [
      { value: 'maintenance', label: m.amounts_maintenance_charge() },
      leaveOut,
    ]
  }
  const charges =
    type === 'financing'
      ? labels.financing.map((charge) => ({
          value: charge.id,
          label: charge.name ?? m.amounts_financing_charge(),
        }))
      : labels.usage
          .filter((charge) => charge.kind === usageKind(type))
          .map((charge) => ({ value: charge.id, label: chargeName(charge) }))
  return [
    ...charges,
    { value: NEW, label: m.charge_invoice_fix_option_new() },
    leaveOut,
  ]
}

/** A charge an earlier period of the invoice creates is still a new one. */
const chargeOption = (id: string) => (isNewCharge(id) ? NEW : id)

/** The value a line's choice starts with: the user's earlier one, else the match. */
export function initialChoice(
  stored: string | undefined,
  resolution: LineResolution | undefined,
): string {
  if (stored !== undefined) {
    return stored
  }
  switch (resolution?.type) {
    case 'maintenance':
      return 'maintenance'
    case 'financing':
      return chargeOption(resolution.id)
    case 'usage':
      // Several charges as a whole have no single option: automatic.
      return resolution.ids.length === 1
        ? chargeOption(resolution.ids[0])
        : UNCHOSEN
    case 'new':
      return NEW
    case 'none':
      return SKIP
    case 'choice':
    case undefined:
      return UNCHOSEN
  }
}

export interface CorrectionValues {
  periods: {
    /** `YYYY-MM`, or empty when the invoice has no start. */
    start: string
    lines: { amount: string; target: string }[]
  }[]
}

/** The form's starting values from the stored reading and how its lines matched. */
export function correctionDefaults(
  reading: StoredReading,
  resolutions: readonly ResolvedLine[],
  labels: ChargeLabels,
): CorrectionValues {
  return {
    periods: reading.periods.map((period, at) => ({
      start: period.start?.slice(0, 7) ?? '',
      lines: period.lines.map((line, index) => {
        const resolution = resolutions.find(
          (r) => r.period === at && r.line === index,
        )?.resolution
        const options = optionsFor(line.type, labels)
        // A chosen charge removed since is no option: back to the match.
        const stored = options?.some((option) => option.value === line.target)
          ? line.target
          : undefined
        return {
          amount: line.amount === null ? '' : formatAmountInput(line.amount),
          target:
            options === undefined
              ? UNCHOSEN
              : initialChoice(stored, resolution),
        }
      }),
    })),
  }
}

/** The sum of a period's amounts as typed; undefined when one isn't a sum. */
export function typedSum(
  lines: CorrectionValues['periods'][number]['lines'],
): number | undefined {
  let sum = 0
  for (const line of lines) {
    const amount = typedAmount.safeParse(line.amount)
    if (!amount.success) {
      return undefined
    }
    sum += amount.data
  }
  return sum
}

/**
 * The server function's input: null for what the user left as it was. A null
 * target is the automatic match, so a charge chosen earlier is sent again.
 */
export function correctionInput(
  ids: { propertyId: string; documentId: string; version: string },
  reading: StoredReading,
  values: CorrectionValues,
  initial: CorrectionValues,
): SaveCorrectionsFields {
  return {
    ...ids,
    periods: values.periods.map((period, at) => {
      const was = initial.periods[at]
      return {
        start:
          period.start === '' || period.start === was.start
            ? null
            : period.start,
        lines: period.lines.map((line, index) => {
          const before = was.lines[index]
          return {
            amount:
              line.amount.trim() === '' || line.amount === before.amount
                ? null
                : line.amount,
            target:
              line.target === UNCHOSEN ||
              (line.target === before.target &&
                line.target !== reading.periods[at].lines[index].target)
                ? null
                : line.target,
          }
        }),
      }
    }),
  }
}
