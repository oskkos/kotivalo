// Matching a charge invoice's lines to the flat's charges (openspec:
// charge-invoice-reading, "Matching an invoice's lines to the flat's charges";
// design decision 7). Pure: the flat's charges are passed in as they stand
// for the period being compared.
import {
  valueInMonth,
  type Month,
  type Period,
} from '#/features/recurring-amounts/periods'
import type { ChargeBasis, ChargeKind } from '#/lib/charges'
import type { StoredLine, StoredPeriod } from './stored-reading'

/** The longest description or name given to a new charge. */
export const MAX_NEW_NAME_LENGTH = 60

/** A financing charge of the flat, with its periods as they stand. */
export interface FinancingSet {
  id: string
  name: string | null
  periods: readonly Period<number>[]
}

/** A usage charge of the flat, with its periods as they stand. */
export interface UsageSet {
  id: string
  kind: ChargeKind
  basis: ChargeBasis
  description: string | null
  periods: readonly Period<number>[]
}

/** The flat's charges at one point of the comparison. */
export interface ChargeSet {
  maintenance: readonly Period<number>[]
  financing: readonly FinancingSet[]
  usage: readonly UsageSet[]
}

/** What a printed name was remembered for. */
export interface NameMemory {
  name: string
  financingChargeId: string | null
  usageChargeId: string | null
}

/** A charge of the flat. */
export type ChargeRef =
  | { type: 'maintenance' }
  | { type: 'financing'; id: string }
  | { type: 'usage'; id: string }

/** What a new charge can be: the kinds of charge lines are matched within. */
type LineGroup = 'financing' | ChargeKind

/** A charge an earlier period of the same invoice creates. */
export interface CreatedCharge {
  id: string
  group: LineGroup
  /** The printed name it was created from, cleaned (`cleanName`). */
  name: string
}

export interface MatchContext {
  /** The flat's apartment number, left out of printed names. */
  apartmentNumber: string | null
  /** The invoice's unit, left out of printed names. */
  unit: string | null
  names: readonly NameMemory[]
  /** The charges the invoice's earlier periods create. */
  created: readonly CreatedCharge[]
  /** The occupants counted on a month's first day. */
  occupants: (month: Month) => number
}

/** How a line was matched. */
export type LineResolution =
  | { type: 'maintenance' }
  | { type: 'financing'; id: string }
  /** One usage charge, or the several whose sum the line is. */
  | { type: 'usage'; ids: readonly string[] }
  /** No counterpart: a new charge. */
  | { type: 'new' }
  /** The line needs a choice among the charges. */
  | { type: 'choice'; options: readonly ChargeRef[] }
  /** Nothing to compare: left out by the user, or a type that has no charge. */
  | { type: 'none' }

export interface LineMatch {
  index: number
  line: StoredLine
  resolution: LineResolution
  /** Remember the line's name for the charge when accepted. */
  remember: boolean
}

const GENERIC_WORDS = [
  'rahoitusvastike',
  'pääomavastike',
  'finansieringsvederlag',
  'kapitalvederlag',
]

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const collapse = (text: string) => text.replace(/\s+/g, ' ').trim()

/** Charge names are compared ignoring case, as when a charge is added by hand. */
const sameName = (a: string, b: string) =>
  a.toLocaleLowerCase('fi') === b.toLocaleLowerCase('fi')

/** Removes `part` from `text` where it stands as a whole word or words. */
function removePart(text: string, part: string | null): string {
  const wanted = collapse((part ?? '').toLowerCase())
  if (wanted === '') {
    return text
  }
  return text.replace(
    new RegExp(
      `(?<![\\p{L}\\p{N}])${escape(wanted).replace(/ /g, '\\s+')}(?![\\p{L}\\p{N}])`,
      'gu',
    ),
    ' ',
  )
}

/**
 * A printed name as it is compared: lower case, the flat's apartment number
 * and the invoice's unit left out, groups of three or more digits (accounting
 * codes), punctuation and the generic words of a financing charge. A number of
 * one or two digits stays, so `Pääomavastike 4` and `Pääomavastike 5` differ.
 */
export function normaliseName(
  printed: string,
  leaveOut: { apartmentNumber: string | null; unit: string | null },
): string {
  let text = ` ${collapse(printed.toLowerCase())} `
  text = removePart(text, leaveOut.apartmentNumber)
  text = removePart(text, leaveOut.unit)
  for (const word of GENERIC_WORDS) {
    text = text.split(word).join(' ')
  }
  text = text.replace(/\d{3,}/g, ' ')
  text = text.replace(/[^\p{L}\p{N}\s]/gu, ' ')
  return collapse(text)
}

/**
 * The name given to a new charge: as printed, with the unit and the
 * accounting codes left out, at most `MAX_NEW_NAME_LENGTH` characters.
 */
export function cleanName(
  printed: string,
  leaveOut: { apartmentNumber: string | null; unit: string | null },
): string {
  let text = ` ${collapse(printed)} `
  for (const part of [leaveOut.apartmentNumber, leaveOut.unit]) {
    const wanted = collapse(part ?? '')
    if (wanted !== '') {
      text = text.replace(
        new RegExp(
          `(?<![\\p{L}\\p{N}])${escape(wanted).replace(/ /g, '\\s+')}(?![\\p{L}\\p{N}])`,
          'giu',
        ),
        ' ',
      )
    }
  }
  text = text.replace(/\d{3,}/g, ' ')
  return collapse(text).slice(0, MAX_NEW_NAME_LENGTH).trim()
}

/** A month's amount of a usage charge: per occupant times the occupants. */
export function usageAmountIn(
  charge: UsageSet,
  month: Month,
  occupants: (month: Month) => number,
): number | undefined {
  const perUnit = valueInMonth(charge.periods, month)
  if (perUnit === undefined) {
    return undefined
  }
  return charge.basis === 'per_occupant' ? perUnit * occupants(month) : perUnit
}

const inEffect = (periods: readonly Period<number>[], month: Month) =>
  (valueInMonth(periods, month) ?? 0) > 0

/** Whether the latest period starts after `month`: the invoice is older. */
const startsLater = (periods: readonly Period<number>[], month: Month) => {
  const latest = periods.at(-1)
  return latest !== undefined && latest.validFrom > `${month}-01`
}

/** The only element satisfying `test`, or undefined for none or several. */
function only<T>(items: readonly T[], test: (item: T) => boolean) {
  const found = items.filter(test)
  return found.length === 1 ? found[0] : undefined
}

/**
 * Matches the lines of a period, compared in `month`, to the charges as they
 * stand in `set`. A line's corrected `target` comes first; then, for financing
 * and other charges, the name remembered for it, a name equal to the charge's,
 * and the amount.
 */
export function matchLines(
  period: StoredPeriod,
  month: Month,
  set: ChargeSet,
  context: MatchContext,
): LineMatch[] {
  const leaveOut = {
    apartmentNumber: context.apartmentNumber,
    unit: context.unit,
  }
  // The created charges a line of this period has been matched to already.
  const continued = new Set<string>()
  const financingLines = period.lines.filter((l) => l.type === 'financing')

  const financingOptions = (): ChargeRef[] =>
    set.financing.map((charge) => ({ type: 'financing', id: charge.id }))
  const usageOptions = (kind: ChargeKind): ChargeRef[] =>
    set.usage
      .filter((charge) => charge.kind === kind)
      .map((charge) => ({ type: 'usage', id: charge.id }))

  const matches = period.lines.map((line, index): LineMatch => {
    const resolution = resolve(line)
    // A name is remembered for a charge the user chose and for a new one.
    const remember =
      resolution.type === 'new' ||
      (line.target !== undefined &&
        (resolution.type === 'financing' || resolution.type === 'usage'))
    return { index, line, resolution, remember }
  })
  return markSharedCharges(
    markSharedNames(matches, leaveOut, financingOptions),
    financingOptions,
    usageOptions,
  )

  function resolve(line: StoredLine): LineResolution {
    if (line.target === 'skip') {
      return { type: 'none' }
    }
    switch (line.type) {
      case 'extra_maintenance':
      case 'project':
        return { type: 'none' }
      case 'maintenance':
        return { type: 'maintenance' }
      case 'financing':
        return financing(line)
      case 'water':
      case 'parking':
      case 'sauna':
        return usage(line, line.type)
      case 'telecom':
      case 'other':
        return otherUsage(line)
    }
  }

  /**
   * A line the user set to a new charge: the charge an earlier period created
   * from the same name, or a new one under the rules of adding it by hand (a
   * financing charge's name is given and not taken, another charge has a
   * description). Otherwise it needs a choice.
   */
  function chosenNew(line: StoredLine, group: LineGroup): LineResolution {
    const name = cleanName(line.name, leaveOut)
    const earlier = context.created.find(
      (charge) =>
        charge.group === group &&
        sameName(charge.name, name) &&
        !continued.has(charge.id),
    )
    if (earlier) {
      continued.add(earlier.id)
      return group === 'financing'
        ? { type: 'financing', id: earlier.id }
        : { type: 'usage', ids: [earlier.id] }
    }
    if (group === 'financing') {
      return name === '' || isTaken(name)
        ? { type: 'choice', options: financingOptions() }
        : { type: 'new' }
    }
    return group === 'other' && name === ''
      ? { type: 'choice', options: usageOptions('other') }
      : { type: 'new' }
  }

  /** Whether a financing charge of the flat, ended or not, has the name. */
  function isTaken(name: string): boolean {
    return set.financing.some(
      (charge) => charge.name !== null && sameName(charge.name, name),
    )
  }

  function financing(line: StoredLine): LineResolution {
    const charges = set.financing
    if (line.target === 'new') {
      return chosenNew(line, 'financing')
    }
    const target = charges.find((charge) => charge.id === line.target)
    if (target) {
      return { type: 'financing', id: target.id }
    }
    const name = normaliseName(line.name, leaveOut)
    const remembered = context.names.find(
      (memory) =>
        memory.name === name &&
        charges.some((charge) => charge.id === memory.financingChargeId),
    )
    if (remembered?.financingChargeId) {
      return { type: 'financing', id: remembered.financingChargeId }
    }
    if (name !== '') {
      const named = only(
        charges,
        (charge) =>
          charge.name !== null && normaliseName(charge.name, leaveOut) === name,
      )
      if (named) {
        return { type: 'financing', id: named.id }
      }
    }
    const current = charges.filter((charge) => inEffect(charge.periods, month))
    if (current.length === 1 && financingLines.length === 1) {
      return { type: 'financing', id: current[0].id }
    }
    if (line.amount !== null) {
      const sameAmount = only(
        charges,
        (charge) => valueInMonth(charge.periods, month) === line.amount,
      )
      if (sameAmount) {
        return { type: 'financing', id: sameAmount.id }
      }
    }
    const later = charges.filter((charge) => startsLater(charge.periods, month))
    if (current.length === 0 && later.length === 1) {
      return { type: 'financing', id: later[0].id }
    }
    if (
      current.length === 0 &&
      later.length === 0 &&
      canNameNewCharge(line) &&
      !isTaken(cleanName(line.name, leaveOut))
    ) {
      return { type: 'new' }
    }
    return { type: 'choice', options: financingOptions() }
  }

  /** A new charge is named as printed, so the printed name must leave something. */
  function canNameNewCharge(line: StoredLine): boolean {
    return cleanName(line.name, leaveOut) !== ''
  }

  function usage(
    line: StoredLine,
    kind: 'water' | 'parking' | 'sauna',
  ): LineResolution {
    const charges = set.usage.filter((charge) => charge.kind === kind)
    if (line.target === 'new') {
      return chosenNew(line, kind)
    }
    const target = charges.find((charge) => charge.id === line.target)
    if (target) {
      return { type: 'usage', ids: [target.id] }
    }
    const current = charges.filter((charge) => inEffect(charge.periods, month))
    if (current.length === 0) {
      return notInEffect(charges, kind) ?? { type: 'new' }
    }
    if (current.length === 1) {
      return { type: 'usage', ids: [current[0].id] }
    }
    const sum = current.reduce(
      (total, charge) =>
        total + (usageAmountIn(charge, month, context.occupants) ?? 0),
      0,
    )
    if (line.amount === sum) {
      return { type: 'usage', ids: current.map((charge) => charge.id) }
    }
    return { type: 'choice', options: usageOptions(kind) }
  }

  function otherUsage(line: StoredLine): LineResolution {
    const charges = set.usage.filter((charge) => charge.kind === 'other')
    if (line.target === 'new') {
      return chosenNew(line, 'other')
    }
    const target = charges.find((charge) => charge.id === line.target)
    if (target) {
      return { type: 'usage', ids: [target.id] }
    }
    const name = normaliseName(line.name, leaveOut)
    const remembered = context.names.find(
      (memory) =>
        memory.name === name &&
        charges.some((charge) => charge.id === memory.usageChargeId),
    )
    if (remembered?.usageChargeId) {
      return { type: 'usage', ids: [remembered.usageChargeId] }
    }
    if (name !== '') {
      const named = only(
        charges,
        (charge) =>
          charge.description !== null &&
          normaliseName(charge.description, leaveOut) === name,
      )
      if (named) {
        return { type: 'usage', ids: [named.id] }
      }
    }
    if (line.amount !== null) {
      const sameAmount = only(
        charges,
        (charge) =>
          usageAmountIn(charge, month, context.occupants) === line.amount,
      )
      if (sameAmount) {
        return { type: 'usage', ids: [sameAmount.id] }
      }
    }
    const current = charges.filter((charge) => inEffect(charge.periods, month))
    if (current.length === 0) {
      const later = notInEffect(charges, 'other')
      if (later) {
        return later
      }
      if (canNameNewCharge(line)) {
        return { type: 'new' }
      }
    }
    return { type: 'choice', options: usageOptions('other') }
  }

  /**
   * With no charge of the kind in effect: the one that starts later, a choice
   * among several such, or undefined when there is none.
   */
  function notInEffect(
    charges: readonly UsageSet[],
    kind: ChargeKind,
  ): LineResolution | undefined {
    const later = charges.filter((charge) => startsLater(charge.periods, month))
    if (later.length === 0) {
      return undefined
    }
    return later.length === 1
      ? { type: 'usage', ids: [later[0].id] }
      : { type: 'choice', options: usageOptions(kind) }
  }
}

/** Two new financing charges can't have the same name: both need a choice. */
function markSharedNames(
  matches: LineMatch[],
  leaveOut: { apartmentNumber: string | null; unit: string | null },
  financingOptions: () => ChargeRef[],
): LineMatch[] {
  const isNew = ({ line, resolution }: LineMatch) =>
    line.type === 'financing' && resolution.type === 'new'
  return matches.map((match) => {
    const name = cleanName(match.line.name, leaveOut)
    const shared =
      isNew(match) &&
      matches.some(
        (other) =>
          other !== match &&
          isNew(other) &&
          sameName(cleanName(other.line.name, leaveOut), name),
      )
    return shared
      ? {
          ...match,
          resolution: { type: 'choice', options: financingOptions() },
        }
      : match
  })
}

/** The charges a resolution stands for, as keys. */
function chargeKeys(resolution: LineResolution): string[] {
  switch (resolution.type) {
    case 'maintenance':
      return ['maintenance']
    case 'financing':
      return [`financing:${resolution.id}`]
    case 'usage':
      return resolution.ids.map((id) => `usage:${id}`)
    case 'new':
    case 'choice':
    case 'none':
      return []
  }
}

/**
 * Two lines matched to one charge is a mistake somewhere, and the later one
 * would overwrite the earlier: both need a choice, also when the user chose
 * the charge for one of them or for both.
 */
function markSharedCharges(
  matches: LineMatch[],
  financingOptions: () => ChargeRef[],
  usageOptions: (kind: ChargeKind) => ChargeRef[],
): LineMatch[] {
  const claims = new Map<string, number[]>()
  matches.forEach(({ resolution }, at) => {
    for (const key of chargeKeys(resolution)) {
      claims.set(key, [...(claims.get(key) ?? []), at])
    }
  })
  const shared = new Set(
    [...claims.values()].filter((at) => at.length > 1).flat(),
  )
  return matches.map((match, at) => {
    if (!shared.has(at)) {
      return match
    }
    const kind = match.line.type
    const options: readonly ChargeRef[] =
      match.resolution.type === 'maintenance'
        ? [{ type: 'maintenance' }]
        : match.resolution.type === 'financing'
          ? financingOptions()
          : usageOptions(
              kind === 'water' || kind === 'parking' || kind === 'sauna'
                ? kind
                : 'other',
            )
    return { ...match, resolution: { type: 'choice', options } }
  })
}
