// What a charge invoice suggests (openspec: charge-invoice-reading, "What a
// charge invoice suggests"; design decision 8). Pure: the stored reading and
// the flat's charges in, the changes to accept, what is only mentioned and
// what stops a one-step accept out. Computed on every view, never stored.
import {
  monthOf,
  valueInMonth,
  type Month,
  type MonthException,
  type Period,
} from '#/features/recurring-amounts/periods'
import {
  occupantsOn,
  type OccupiedTenancy,
} from '#/features/usage-charges/months'
import type { ChargeBasis, ChargeKind } from '#/lib/charges'
import { dayBefore, type IsoDate } from '#/lib/dates'
import {
  cleanName,
  matchLines,
  normaliseName,
  usageAmountIn,
  type ChargeRef,
  type ChargeSet,
  type CreatedCharge,
  type FinancingSet,
  type LineMatch,
  type LineResolution,
  type NameMemory,
  type UsageSet,
} from './match'
import type { StoredLine, StoredReading } from './stored-reading'

/** What the suggestion is computed against: the flat as it stands now. */
export interface FlatForSuggestion {
  apartmentNumber: string | null
  housingCompany: string | null
  /** The first day of the flat's first ownership period. */
  ownedFrom: IsoDate | null
  maintenance: readonly Period<number>[]
  /** The maintenance charge's one-off months. */
  maintenanceExceptions: readonly MonthException[]
  financing: readonly FinancingSet[]
  usage: readonly UsageSet[]
  tenancies: readonly OccupiedTenancy[]
  names: readonly NameMemory[]
}

/** Where a change came from on the invoice. */
interface Origin {
  period: number
  line: number
}

/** A change to accept. A new charge's `id` is `new:<n>`, made real on accept. */
export type Change = Origin &
  (
    | {
        type: 'amount'
        target: ChargeRef
        /** The first day of the month it starts. */
        from: IsoDate
        /** In cents: per occupant for a per-occupant usage charge. */
        amount: number
        /** The amount it replaces; null when the charge had none. */
        previous: number | null
        /** The latest period starts in the same month: it is corrected. */
        correction: boolean
      }
    | {
        type: 'new_financing'
        id: string
        name: string
        from: IsoDate
        amount: number
      }
    | {
        type: 'new_usage'
        id: string
        kind: ChargeKind
        basis: ChargeBasis
        description: string | null
        from: IsoDate
        amount: number
      }
    | {
        type: 'one_off'
        /** The month's first day. */
        month: IsoDate
        amount: number
        /** The month's one-off amount already stored, if any. */
        previous: number | null
      }
  )

/** Whether an id is that of a charge the suggestion creates. */
export const isNewCharge = (id: string) => id.startsWith('new:')

/**
 * The reading with each line that a charge was created from, or that an
 * earlier period's new charge continues on, set to that charge. `idOf` gives
 * the stored id of a `new:<n>`. After an accept the lines then stand for the
 * charges they created and don't suggest them again.
 */
export function withCreatedCharges(
  reading: StoredReading,
  suggestion: Pick<Suggestion, 'changes' | 'resolutions'>,
  idOf: (id: string) => string,
): StoredReading {
  const createdFrom = (p: number, index: number): string | undefined => {
    const resolution = suggestion.resolutions.find(
      (r) => r.period === p && r.line === index,
    )?.resolution
    switch (resolution?.type) {
      case 'new': {
        const change = suggestion.changes.find(
          (c) =>
            c.period === p &&
            c.line === index &&
            (c.type === 'new_financing' || c.type === 'new_usage'),
        )
        return change && 'id' in change ? change.id : undefined
      }
      case 'financing':
        return isNewCharge(resolution.id) ? resolution.id : undefined
      case 'usage':
        // A line that is several charges' sum has no single one to stand for.
        return resolution.ids.length === 1 && isNewCharge(resolution.ids[0])
          ? resolution.ids[0]
          : undefined
      default:
        return undefined
    }
  }
  return {
    ...reading,
    periods: reading.periods.map((period, p) => ({
      ...period,
      lines: period.lines.map((line, index) => {
        const id = createdFrom(p, index)
        return id === undefined ? line : { ...line, target: idOf(id) }
      }),
    })),
  }
}

/** What is said and nothing changed. */
export type Mention =
  | { type: 'project_fee'; period: number; line: number }
  | { type: 'extra_maintenance_left'; period: number; line: number }
  /** No recorded maintenance line, or no maintenance charge in the month. */
  | { type: 'extra_maintenance_alone'; period: number; line: number }
  | { type: 'missing_from_invoice'; period: number; target: ChargeRef }
  | {
      type: 'occupants_differ'
      period: number
      line: number
      target: ChargeRef
      invoice: number
      tenancy: number
    }
  | { type: 'before_ownership'; period: number }
  | { type: 'older_than_charges'; period: number; target: ChargeRef }
  | { type: 'amount_unknown'; period: number; line: number }

/** What stops a one-step accept, or after a correction only warns. */
export type Problem =
  | { type: 'start_missing'; period: number }
  | {
      type: 'needs_choice'
      period: number
      line: number
      options: readonly ChargeRef[]
    }
  | {
      type: 'total_differs'
      period: number
      total: number
      /** The lines' sum; null when a line has no amount. */
      sum: number | null
    }
  | { type: 'unit_differs'; unit: string }
  | { type: 'company_differs'; company: string }

/** A name to remember for a charge when the changes are accepted. */
export interface Remembered {
  /** The normalised printed name. */
  name: string
  target: ChargeRef
}

/** How a line was matched, for the correction page. */
export interface ResolvedLine {
  period: number
  line: number
  resolution: LineResolution
}

export interface Suggestion {
  /** What the document is: only a charge invoice suggests changes. */
  kind: StoredReading['kind']
  changes: Change[]
  mentions: Mention[]
  /** Stop a one-step accept. */
  blocking: Problem[]
  /** The same kind of problems, once the reading has been corrected and saved. */
  warnings: Problem[]
  remembered: Remembered[]
  /** How each line of a period with a start was matched. */
  resolutions: ResolvedLine[]
  /** A hash of the changes: what the user saw is what is accepted. */
  key: string
}

/** The two problems of the whole invoice and the one of each period's sum. */
const WARNED_AFTER_REVIEW = new Set<Problem['type']>([
  'total_differs',
  'unit_differs',
  'company_differs',
])

const firstDay = (month: Month): IsoDate => `${month}-01`

/** Text compared ignoring case and spaces. */
const squash = (text: string) => text.toLowerCase().replace(/\s+/g, '')

const COMPANY_FORMS = ['asunto oy', 'as oy', 'bostads ab', 'bab']

/** A housing company's name without its legal form, case, spaces and punctuation. */
function companyKey(name: string): string {
  let text = ` ${name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')} `
  for (const form of COMPANY_FORMS) {
    text = text.split(` ${form} `).join(' ')
  }
  return text.replace(/\s+/g, '')
}

/**
 * An unrelated 53-bit string hash (cyrb53): equal changes, equal key, and an
 * equal stored reading, equal version.
 */
export function hash(text: string): string {
  let h1 = 0xdeadbeef
  let h2 = 0x41c6ce57
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i)
    h1 = Math.imul(h1 ^ code, 2654435761)
    h2 = Math.imul(h2 ^ code, 1597334677)
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909)
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909)
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36)
}

type Comparison =
  | { result: 'same' }
  | { result: 'older' }
  | { result: 'set'; previous: number | null; correction: boolean }

/**
 * An amount compared in a month with a charge's periods, never a one-off
 * amount: nothing when equal, a new amount from the month when the latest
 * period starts earlier, a correction when it starts in the month, and
 * nothing when it starts later (the invoice is older).
 */
function compare(
  periods: readonly Period<number>[],
  month: Month,
  amount: number,
): Comparison {
  if (valueInMonth(periods, month) === amount) {
    return { result: 'same' }
  }
  const latest = periods.at(-1)
  if (latest === undefined) {
    return { result: 'set', previous: null, correction: false }
  }
  const from = firstDay(month)
  if (latest.validFrom > from) {
    return { result: 'older' }
  }
  return {
    result: 'set',
    previous: latest.value,
    correction: latest.validFrom === from,
  }
}

/** The periods after a new amount from `from`, or a corrected latest one. */
function withAmount(
  periods: readonly Period<number>[],
  from: IsoDate,
  amount: number,
  correction: boolean,
): Period<number>[] {
  const latest = periods.at(-1)
  if (latest === undefined) {
    return [{ validFrom: from, validTo: null, value: amount }]
  }
  if (correction) {
    return [...periods.slice(0, -1), { ...latest, value: amount }]
  }
  return [
    ...periods.slice(0, -1),
    { ...latest, validTo: latest.validTo ?? dayBefore(from) },
    { validFrom: from, validTo: null, value: amount },
  ]
}

/** The month a period is compared in: its first, or the ownership's if later. */
export function comparedMonth(start: IsoDate, ownedFrom: IsoDate | null) {
  const month = monthOf(start)
  const owned = ownedFrom === null ? month : monthOf(ownedFrom)
  return month < owned ? owned : month
}

/**
 * A line with the monthly amount the user typed. The printed unit price no
 * longer holds, so it becomes the amount over the quantity, or over the
 * occupants when the line has no quantity, when whole cents.
 */
export function withTypedAmount(
  line: StoredLine,
  amount: number,
  occupants: number,
): StoredLine {
  if (amount === line.amount) {
    return line
  }
  const typed = { ...line, amount, unitPrice: null }
  const quantity = line.quantity ?? (occupants > 0 ? occupants : null)
  return { ...typed, unitPrice: unitPriceOf({ ...typed, quantity }) }
}

/** The unit price of a line: its own, or its amount over its quantity when whole cents. */
function unitPriceOf(line: StoredLine): number | null {
  if (line.unitPrice !== null) {
    return line.unitPrice
  }
  if (line.amount === null || line.quantity === null) {
    return null
  }
  const each = line.amount / line.quantity
  return Math.abs(each - Math.round(each)) < 1e-9 ? Math.round(each) : null
}

/** What a new usage charge of the line is: water per occupant when priced per person. */
function newUsageOf(
  line: StoredLine,
  leaveOut: { apartmentNumber: string | null; unit: string | null },
):
  | {
      kind: ChargeKind
      basis: ChargeBasis
      description: string | null
      amount: number
    }
  | undefined {
  if (line.amount === null) {
    return undefined
  }
  switch (line.type) {
    case 'water': {
      const perOccupant =
        line.basis === 'person' &&
        line.unitPrice !== null &&
        line.quantity !== null &&
        Math.round(line.unitPrice * line.quantity) === line.amount
      return {
        kind: 'water',
        basis: perOccupant ? 'per_occupant' : 'fixed',
        description: null,
        amount: perOccupant ? (line.unitPrice ?? line.amount) : line.amount,
      }
    }
    case 'parking':
    case 'sauna':
      return {
        kind: line.type,
        basis: 'fixed',
        description: null,
        amount: line.amount,
      }
    default:
      return {
        kind: 'other',
        basis: 'fixed',
        description: cleanName(line.name, leaveOut),
        amount: line.amount,
      }
  }
}

/** The lines' sum, or null when a line has no amount. */
function sumOf(lines: readonly StoredLine[]): number | null {
  let sum = 0
  for (const line of lines) {
    if (line.amount === null) {
      return null
    }
    sum += line.amount
  }
  return sum
}

export function suggestChanges(
  reading: StoredReading,
  flat: FlatForSuggestion,
  options: { reviewed: boolean },
): Suggestion {
  const problems: Problem[] = []
  const suggestion: Suggestion = {
    kind: reading.kind,
    changes: [],
    mentions: [],
    blocking: [],
    warnings: [],
    remembered: [],
    resolutions: [],
    key: '',
  }
  if (reading.kind !== 'charge_invoice') {
    return { ...suggestion, key: hash('[]') }
  }

  const leaveOut = {
    apartmentNumber: flat.apartmentNumber,
    unit: reading.unit,
  }
  const ownedMonth = flat.ownedFrom === null ? null : monthOf(flat.ownedFrom)
  let nextNew = 0

  // The flat's charges as the periods processed so far leave them.
  let set: ChargeSet = {
    maintenance: flat.maintenance,
    financing: flat.financing,
    usage: flat.usage,
  }
  const occupants = (month: Month) =>
    occupantsOn(flat.tenancies, firstDay(month))
  const created: CreatedCharge[] = []
  const context = {
    apartmentNumber: flat.apartmentNumber,
    unit: reading.unit,
    names: flat.names,
    created,
    occupants,
  }

  if (
    reading.unit !== null &&
    flat.apartmentNumber !== null &&
    squash(reading.unit) !== squash(flat.apartmentNumber)
  ) {
    problems.push({ type: 'unit_differs', unit: reading.unit })
  }
  if (
    reading.company !== null &&
    flat.housingCompany !== null &&
    companyKey(reading.company) !== companyKey(flat.housingCompany)
  ) {
    problems.push({ type: 'company_differs', company: reading.company })
  }

  const setAmount = (
    target: ChargeRef,
    periods: readonly Period<number>[],
    from: IsoDate,
    amount: number,
    correction: boolean,
  ) => {
    const next = withAmount(periods, from, amount, correction)
    set = {
      maintenance: target.type === 'maintenance' ? next : set.maintenance,
      financing: set.financing.map((c) =>
        target.type === 'financing' && c.id === target.id
          ? { ...c, periods: next }
          : c,
      ),
      usage: set.usage.map((c) =>
        target.type === 'usage' && c.id === target.id
          ? { ...c, periods: next }
          : c,
      ),
    }
  }

  reading.periods.forEach((period, p) => {
    const sum = sumOf(period.lines)
    if (period.total !== null && sum !== period.total) {
      problems.push({
        type: 'total_differs',
        period: p,
        total: period.total,
        sum,
      })
    }
    if (period.start === null) {
      problems.push({ type: 'start_missing', period: p })
      return
    }
    const startMonth = monthOf(period.start)
    if (
      ownedMonth !== null &&
      period.end !== null &&
      monthOf(period.end) < ownedMonth
    ) {
      suggestion.mentions.push({ type: 'before_ownership', period: p })
      return
    }
    const month = comparedMonth(period.start, flat.ownedFrom)
    const from = firstDay(month)
    const matches = matchLines(period, month, set, context)
    for (const match of matches) {
      suggestion.resolutions.push({
        period: p,
        line: match.index,
        resolution: match.resolution,
      })
    }

    const before = set
    const covered = new Set<string>()
    for (const match of matches) {
      cover(match, covered)
    }

    for (const match of matches) {
      const { line, index, resolution } = match
      const origin = { period: p, line: index }
      if (line.target === 'skip') {
        continue
      }
      if (line.type === 'project') {
        suggestion.mentions.push({ type: 'project_fee', ...origin })
        continue
      }
      if (line.type === 'extra_maintenance') {
        continue
      }
      if (resolution.type === 'choice') {
        problems.push({
          type: 'needs_choice',
          ...origin,
          options: resolution.options,
        })
        continue
      }
      if (resolution.type === 'none') {
        continue
      }
      if (resolution.type === 'new') {
        addNew(match, origin)
        continue
      }
      if (resolution.type === 'maintenance') {
        changeAmount(
          { type: 'maintenance' },
          set.maintenance,
          line.amount,
          match,
        )
        continue
      }
      if (resolution.type === 'financing') {
        const charge = set.financing.find((c) => c.id === resolution.id)
        if (charge) {
          changeAmount(
            { type: 'financing', id: charge.id },
            charge.periods,
            line.amount,
            match,
          )
        }
        continue
      }
      if (resolution.ids.length > 1) {
        // The sum of several charges is the line's: nothing to change.
        continue
      }
      const charge = set.usage.find((c) => c.id === resolution.ids[0])
      if (charge) {
        changeUsage(charge, match)
      }
    }

    handleExtraMaintenance(period, p, month, matches)
    mentionMissing(p, month, before, covered, matches)

    function changeAmount(
      target: ChargeRef,
      periods: readonly Period<number>[],
      amount: number | null,
      match: LineMatch,
    ) {
      const origin = { period: p, line: match.index }
      if (amount === null) {
        suggestion.mentions.push({ type: 'amount_unknown', ...origin })
        return
      }
      const outcome = compare(periods, month, amount)
      if (outcome.result === 'same') {
        remember(match, target)
        return
      }
      if (outcome.result === 'older') {
        suggestion.mentions.push({
          type: 'older_than_charges',
          period: p,
          target,
        })
        return
      }
      suggestion.changes.push({
        type: 'amount',
        ...origin,
        target,
        from,
        amount,
        previous: outcome.previous,
        correction: outcome.correction,
      })
      remember(match, target)
      setAmount(target, periods, from, amount, outcome.correction)
    }

    function changeUsage(charge: UsageSet, match: LineMatch) {
      const origin = { period: p, line: match.index }
      const target: ChargeRef = { type: 'usage', id: charge.id }
      if (charge.basis === 'per_occupant') {
        const persons = occupants(month)
        if (match.line.quantity !== null && match.line.quantity !== persons) {
          suggestion.mentions.push({
            type: 'occupants_differ',
            ...origin,
            target,
            invoice: match.line.quantity,
            tenancy: persons,
          })
          return
        }
        changeAmount(target, charge.periods, unitPriceOf(match.line), match)
        return
      }
      changeAmount(target, charge.periods, match.line.amount, match)
    }

    function addNew(match: LineMatch, origin: Origin) {
      const { line } = match
      if (line.type === 'financing') {
        if (line.amount === null) {
          suggestion.mentions.push({ type: 'amount_unknown', ...origin })
          return
        }
        const id = `new:${String(nextNew)}`
        nextNew += 1
        const name = cleanName(line.name, leaveOut)
        created.push({ id, group: 'financing', name })
        suggestion.changes.push({
          type: 'new_financing',
          ...origin,
          id,
          name,
          from,
          amount: line.amount,
        })
        set = {
          ...set,
          financing: [
            ...set.financing,
            {
              id,
              name,
              periods: [{ validFrom: from, validTo: null, value: line.amount }],
            },
          ],
        }
        remember(match, { type: 'financing', id })
        return
      }
      const made = newUsageOf(line, leaveOut)
      if (made === undefined) {
        suggestion.mentions.push({ type: 'amount_unknown', ...origin })
        return
      }
      const id = `new:${String(nextNew)}`
      nextNew += 1
      created.push({
        id,
        group: made.kind,
        name: cleanName(line.name, leaveOut),
      })
      suggestion.changes.push({
        type: 'new_usage',
        ...origin,
        id,
        kind: made.kind,
        basis: made.basis,
        description: made.description,
        from,
        amount: made.amount,
      })
      set = {
        ...set,
        usage: [
          ...set.usage,
          {
            id,
            kind: made.kind,
            basis: made.basis,
            description: made.description,
            periods: [{ validFrom: from, validTo: null, value: made.amount }],
          },
        ],
      }
      remember(match, { type: 'usage', id })
    }

    function remember(match: LineMatch, target: ChargeRef) {
      if (!match.remember || target.type === 'maintenance') {
        return
      }
      const name = normaliseName(match.line.name, leaveOut)
      if (name === '') {
        return
      }
      suggestion.remembered = [
        ...suggestion.remembered.filter((r) => r.name !== name),
        { name, target },
      ]
    }

    function handleExtraMaintenance(
      source: (typeof reading.periods)[number],
      at: number,
      inMonth: Month,
      all: LineMatch[],
    ) {
      const extras = all.filter(
        ({ line }) =>
          line.type === 'extra_maintenance' && line.target !== 'skip',
      )
      if (extras.length === 0) {
        return
      }
      const singleMonth =
        source.end !== null && monthOf(source.end) === startMonth
      if (!singleMonth) {
        for (const { index } of extras) {
          suggestion.mentions.push({
            type: 'extra_maintenance_left',
            period: at,
            line: index,
          })
        }
        return
      }
      const lines = all
        .map(({ line }) => line)
        .filter(
          (line) =>
            (line.type === 'maintenance' ||
              line.type === 'extra_maintenance') &&
            line.target !== 'skip',
        )
      if (
        !lines.some((line) => line.type === 'maintenance') ||
        valueInMonth(set.maintenance, inMonth) === undefined
      ) {
        // A one-off replaces the month's amount: the extra alone isn't it, and
        // a month before the maintenance charge's first period has none.
        for (const { index } of extras) {
          suggestion.mentions.push({
            type: 'extra_maintenance_alone',
            period: at,
            line: index,
          })
        }
        return
      }
      const total = sumOf(lines)
      if (total === null) {
        suggestion.mentions.push({
          type: 'amount_unknown',
          period: at,
          line: extras[0].index,
        })
        return
      }
      const existing = flat.maintenanceExceptions.find(
        (e) => e.month === inMonth,
      )
      if (existing?.amount === total) {
        return
      }
      suggestion.changes.push({
        type: 'one_off',
        period: at,
        line: extras[0].index,
        month: firstDay(inMonth),
        amount: total,
        previous: existing?.amount ?? null,
      })
    }
  })

  for (const problem of problems) {
    const list =
      options.reviewed && WARNED_AFTER_REVIEW.has(problem.type)
        ? suggestion.warnings
        : suggestion.blocking
    list.push(problem)
  }
  suggestion.key = hash(
    JSON.stringify([suggestion.changes, suggestion.remembered]),
  )
  return suggestion

  /** Marks the charges a line stands for, so they are not "missing". */
  function cover(match: LineMatch, covered: Set<string>) {
    const { resolution } = match
    if (resolution.type === 'maintenance') {
      covered.add('maintenance')
    } else if (resolution.type === 'financing') {
      covered.add(`financing:${resolution.id}`)
    } else if (resolution.type === 'usage') {
      for (const id of resolution.ids) {
        covered.add(`usage:${id}`)
      }
    } else if (resolution.type === 'choice') {
      for (const option of resolution.options) {
        covered.add(
          option.type === 'maintenance'
            ? 'maintenance'
            : `${option.type}:${option.id}`,
        )
      }
    }
  }

  /** The charges in effect in the month that no line stands for are only mentioned. */
  function mentionMissing(
    p: number,
    month: Month,
    charges: ChargeSet,
    covered: Set<string>,
    matches: LineMatch[],
  ) {
    const wasLeftOut = (kind: ChargeKind) =>
      matches.some(
        ({ line }) =>
          line.target === 'skip' &&
          (kind === 'other'
            ? line.type === 'telecom' || line.type === 'other'
            : line.type === kind),
      )
    if (
      (valueInMonth(charges.maintenance, month) ?? 0) > 0 &&
      !covered.has('maintenance')
    ) {
      suggestion.mentions.push({
        type: 'missing_from_invoice',
        period: p,
        target: { type: 'maintenance' },
      })
    }
    for (const charge of charges.financing) {
      if (
        (valueInMonth(charge.periods, month) ?? 0) > 0 &&
        !covered.has(`financing:${charge.id}`)
      ) {
        suggestion.mentions.push({
          type: 'missing_from_invoice',
          period: p,
          target: { type: 'financing', id: charge.id },
        })
      }
    }
    for (const charge of charges.usage) {
      if (
        (usageAmountIn(charge, month, occupants) ?? 0) > 0 &&
        !covered.has(`usage:${charge.id}`) &&
        !wasLeftOut(charge.kind)
      ) {
        suggestion.mentions.push({
          type: 'missing_from_invoice',
          period: p,
          target: { type: 'usage', id: charge.id },
        })
      }
    }
  }
}
