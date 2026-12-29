// A flat's year for one user as form 7H rows (openspec: year-summary). Pure
// functions over plain values: nothing is stored, and the rules of each
// feature are reused, not copied (a month's charges, usage charges, the
// category's row, the split on a date). Every amount counts at the user's
// share on the date that decides it (the cash basis); a part is rounded to
// the cent once, from the exact sum.
import type { Period } from '#/features/ownership/periods'
import {
  chargeMonth,
  type ChargePeriods,
} from '#/features/recurring-amounts/charges'
import {
  monthOf,
  type Month,
  type MonthException,
  type Period as ValuePeriod,
} from '#/features/recurring-amounts/periods'
import {
  rentMonths,
  type PaymentOfMonth,
} from '#/features/rent-payments/status'
import type { FeeOfTenancy } from '#/features/tenancies/fees'
import { fullName, tenantNames, type TenantName } from '#/lib/tenant-names'
import { vacantMonth } from '#/features/tenancies/vacancy'
import { CATEGORIES, type SummaryRow } from '#/features/transactions/categories'
import { deductionOf } from '#/features/transactions/deduction'
import {
  usageChargesOfMonth,
  type OccupiedTenancy,
  type UsageChargePeriods,
} from '#/features/usage-charges/months'
import { USAGE_CHARGE_ROWS } from '#/features/usage-charges/rows'
import { addDays, type IsoDate } from '#/lib/dates'
import type {
  ChargeKind,
  FinancingTreatment,
  ImprovementDeduction,
  TransactionCategory,
} from '#/server/db/schema'
import { improvementYear } from './improvements'
import { holderShare, lastDayCounted, shareOn, type Holder } from './shares'

export { type Holder } from './shares'

/** The form 7H rows the summary fills, in the order of the form. */
export const ROW_NUMBERS = ['2.1', '2.2', '2.3', '2.4', '2.5'] as const
export type RowNumber = (typeof ROW_NUMBERS)[number]

const ROW_OF: Record<SummaryRow | 'capital_charges', RowNumber> = {
  gross_rent: '2.1',
  maintenance_and_water: '2.2',
  capital_charges: '2.3',
  annual_repairs: '2.4',
  other_costs: '2.5',
}

/** What a part of a row is made of. */
export type PartKey =
  | 'rent_payments'
  | TransactionCategory
  | 'maintenance_charge'
  | 'financing_charge'
  // Damage kept from deposits: a negative part of row 2.4.
  | 'deposit_damage'
  // A usage charge of the kind, as the housing company charges it.
  | ChargeKind
  // The tenths of the improvements deducted in the year: row 2.5.
  | 'improvement_tenths'
  // Tenths not yet deducted when the share fell: the acquisition cost.
  | 'improvement_remainder'

export interface Part {
  key: PartKey
  /** The user's share of the part, cents. */
  cents: number
}

export interface Row {
  /** In the order of `PART_ORDER`, leaving out parts of 0. */
  parts: Part[]
  /** The parts' sum, cents. */
  cents: number
}

/** The order parts are shown in. */
export const PART_ORDER: readonly PartKey[] = [
  'rent_payments',
  'tenant_water_charge',
  'other_income',
  'maintenance_charge',
  'water',
  'water_charge',
  'financing_charge',
  'annual_repair',
  'deposit_damage',
  'insurance',
  'other_expense',
  'improvement_tenths',
  'parking',
  'sauna',
  'other',
]

/** What an item is, for showing and linking it (openspec: year-summary). */
export type ItemSource =
  | {
      kind: 'payment'
      tenancyId: string
      month: Month
      tenants: readonly TenantName[] | null
      fromDeposit: boolean
    }
  | {
      kind: 'entry'
      id: string
      category: TransactionCategory
      note: string | null
      /** Which of an improvement's ten tenths the year is, from 1. */
      tenth?: number
    }
  | {
      kind: 'month'
      month: Month
      /** The charge's own id: charges with the same name stay apart. */
      id: string
      name: string | null
      /** Set when the month has a one-off charge or usage charge (its note). */
      oneOff?: { note: string | null }
    }
  | {
      kind: 'deposit_damage'
      tenancyId: string
      tenants: readonly TenantName[] | null
    }

/**
 * One amount a part is counted from, in full, with the holder's share on the
 * date that decides it. Items the holder had no share on are left out.
 */
export interface Item {
  /** Null for what is counted in no row: capitalised charges, the acquisition cost. */
  row: RowNumber | null
  part: PartKey
  /** The whole flat's amount, cents. */
  cents: number
  /** The payment date, entry date, month's first day or return date. */
  date: IsoDate
  /**
   * The holder's basis points on `date`, above 0; for an improvement's
   * tenth, its counted share.
   */
  share: number
  /** Counted as `cents × multiplier ÷ divisor`; both 1 unless set. */
  multiplier?: number
  divisor?: number
  source: ItemSource
}

/** An entry as the summary reads it. */
export interface SummaryEntry {
  id: string
  category: TransactionCategory
  note: string | null
  /** Positive, cents. */
  amount: number
  date: IsoDate
  /** An improvement's deduction choice; null for other categories. */
  improvementDeduction: ImprovementDeduction | null
}

/** A tenancy as the summary reads it. */
export interface SummaryTenancy {
  id: string
  tenants: TenantName[]
  validFrom: IsoDate
  /** The last day; null while an open-ended tenancy runs. */
  validTo: IsoDate | null
  dueDay: number
  /** Occupants periods, for per-occupant usage charges and fees. */
  occupants: readonly ValuePeriod<number>[]
  /** The tenancy's rent periods and tenant fees, for the rent status. */
  rent: readonly ValuePeriod<number>[]
  /** The tenancy's one-off rent months. */
  rentExceptions: readonly MonthException[]
  fees: readonly FeeOfTenancy[]
}

/** A payment as the summary reads it. */
export interface SummaryPayment extends PaymentOfMonth {
  /** Rent kept from the deposit, recorded with the deposit return. */
  fromDeposit?: boolean
}

/** A deposit return as the summary reads it. */
export interface SummaryDepositReturn {
  tenancyId: string
  returnedOn: IsoDate
  /** Kept for damage, cents. */
  damageKept: number
}

/** The housing company details stored on the flat. */
export interface HousingCompany {
  name: string | null
  businessId: string | null
  apartmentNumber: string | null
}

/** One flat's data for a year, as plain values. */
export interface FlatYearInput {
  propertyId: string
  housingCompany: HousingCompany
  /** The flat's ownership periods, with everyone's shares. */
  ownership: readonly Period[]
  tenancies: readonly SummaryTenancy[]
  /** Payments of any month and date; the summary picks by payment date. */
  payments: readonly SummaryPayment[]
  /**
   * The year's entries, and the improvements with the ten-year deduction of
   * the nine years before (their tenths run into the year).
   */
  entries: readonly SummaryEntry[]
  charges: ChargePeriods
  treatments: readonly ValuePeriod<FinancingTreatment>[]
  usageCharges: readonly UsageChargePeriods[]
  /** The deposit returns of the flat's tenancies; the summary picks the year's. */
  depositReturns?: readonly SummaryDepositReturn[]
}

/** The flat details form 7H asks for. */
export interface FlatDetails extends HousingCompany {
  tenant: { kind: 'one'; name: string } | { kind: 'several' } | { kind: 'none' }
  /** Null without a tenancy in the year. */
  period: { from: IsoDate; to: IsoDate } | null
  /**
   * Every tenancy of the year in start order, each clipped to the year and to
   * today. Used by the PDF; `tenant` and `period` are what the screen shows.
   */
  tenancies: { name: string; from: IsoDate; to: IsoDate }[]
  /** Basis points at the end of the user's period in the year. */
  share: number
}

export type HousingDetail = 'name' | 'business_id' | 'apartment_number'

/** What needs checking in the year; no check changes a figure. */
export type Check =
  | { kind: 'unpaid'; months: Month[] }
  | { kind: 'partly_paid'; months: { month: Month; missing: number }[] }
  | {
      kind: 'vacant'
      months: Month[]
      /** What the months' costs are in each row, at the share; no row of 0. */
      rows: { row: RowNumber; cents: number }[]
    }
  | { kind: 'details_missing'; missing: HousingDetail[] }
  | { kind: 'treatment_not_set'; months: Month[] }
  | { kind: 'share_changed'; on: IsoDate; from: number; to: number }
  | {
      kind: 'improvement_before_letting'
      entries: { id: string; date: IsoDate; note: string | null }[]
    }

export interface FlatYear {
  propertyId: string
  /** The user had a share above 0 on some day of the year, up to today. */
  included: boolean
  rows: Record<RowNumber, Row>
  /** Counted in no row, at the user's share (cents). */
  outside: {
    capitalised: number
    /** The year's improvements added to the acquisition cost by choice. */
    improvements: number
    /** Tenths not yet deducted, added to the acquisition cost as the share fell. */
    improvementRemainder: number
    /** Damage compensation over the year's annual repairs. */
    depositDamage: number
  }
  details: FlatDetails
  checks: Check[]
}

const WHOLE = 10000

const monthIn = (year: number, index: number): Month =>
  `${String(year)}-${String(index + 1).padStart(2, '0')}`

/** The months of the year counted: up to the current one in the current year. */
export function monthsCounted(year: number, today: IsoDate): Month[] {
  const current = monthOf(today)
  return Array.from({ length: 12 }, (_, i) => monthIn(year, i)).filter(
    (month) => month <= current,
  )
}

/** Whether the user had a share above 0 on some day of the year up to today. */
export function ownedInYear(
  ownership: readonly Period[],
  holder: Holder,
  year: number,
  today: IsoDate,
): boolean {
  const first = `${String(year)}-01-01`
  const last = `${String(year)}-12-31` < today ? `${String(year)}-12-31` : today
  return ownership.some(
    (period) =>
      holderShare(period, holder) > 0 &&
      period.validFrom <= last &&
      (period.validTo === null || period.validTo >= first) &&
      first <= last,
  )
}

/** Rounds `sum of amount × basis points ÷ divisor` to cents, halves up. */
const toCents = (weighted: number, divisor = 1): number =>
  Math.floor((2 * weighted + divisor * WHOLE) / (2 * divisor * WHOLE))

/**
 * Sums of amount × basis points by part, then rounded once each, in
 * integers. A part's items share one divisor (a tenth for an improvement's
 * tenths).
 */
class Weighted {
  private readonly sums = new Map<PartKey, { sum: number; divisor: number }>()

  add(key: PartKey, cents: number, basisPoints: number, divisor = 1) {
    const current = this.sums.get(key) ?? { sum: 0, divisor }
    if (current.divisor !== divisor) {
      throw new Error(`Part ${key} mixes divisors`)
    }
    this.sums.set(key, { sum: current.sum + cents * basisPoints, divisor })
  }

  cents(key: PartKey): number {
    const part = this.sums.get(key)
    return part === undefined ? 0 : toCents(part.sum, part.divisor)
  }

  parts(keys: readonly PartKey[]): Part[] {
    return PART_ORDER.filter((key) => keys.includes(key)).flatMap((key) => {
      const cents = this.cents(key)
      return cents > 0 ? [{ key, cents }] : []
    })
  }
}

const rowOf = (parts: Part[]): Row => ({
  parts,
  cents: parts.reduce((sum, part) => sum + part.cents, 0),
})

export interface FlatYearOptions {
  /**
   * Show only the tenancies of the days the holder had a share above 0, for a
   * former owner (openspec: year-summary, "Tenants in a former owner's
   * period"), in the flat details and the breakdown's tenant names. Without
   * it they cover the whole year.
   */
  ownDaysOnly?: boolean
}

/** What `collect()` finds in one pass over the flat's year. */
interface Collected {
  months: Month[]
  items: Item[]
  outside: Item[]
  treatmentNotSet: Month[]
  vacant: Month[]
  /** The items of the vacant months that are counted in a row. */
  vacantItems: Item[]
}

/**
 * Goes through the flat's payments, entries, charge months, usage charge
 * months and deposit returns once, as items at the holder's share. What the
 * rows, the outside figures and the breakdown show all come from these.
 */
function collect(
  input: FlatYearInput,
  holder: Holder,
  year: number,
  today: IsoDate,
  options: FlatYearOptions = {},
): Collected {
  const { ownership } = input
  const shareAt = (date: IsoDate) => shareOn(ownership, holder, date)
  const inYear = (date: IsoDate) => date.startsWith(`${String(year)}-`)
  const items: Item[] = []
  const outside: Item[] = []
  // A former owner sees only the tenants of their own days, as in
  // `flatDetails()`: rent paid in advance by a later tenant stays unnamed.
  const spans =
    options.ownDaysOnly === true
      ? holderSpans(ownership, holder, year, today)
      : null
  const tenantOf = (tenancyId: string) => {
    const tenancy = input.tenancies.find((t) => t.id === tenancyId)
    if (
      tenancy === undefined ||
      (spans !== null &&
        !spans.some(
          (span) =>
            tenancy.validFrom <= span.to &&
            (tenancy.validTo === null || tenancy.validTo >= span.from),
        ))
    ) {
      return null
    }
    return tenancy.tenants
  }
  const add = (
    list: Item[],
    row: RowNumber | null,
    part: PartKey,
    cents: number,
    date: IsoDate,
    source: ItemSource,
  ) => {
    const share = shareAt(date)
    // A one-off month at 0 is listed, so the breakdown can show it.
    const listed =
      cents !== 0 || (source.kind === 'month' && source.oneOff !== undefined)
    if (listed && share > 0) {
      list.push({ row, part, cents, date, share, source })
    }
  }

  for (const payment of input.payments) {
    if (inYear(payment.paidOn)) {
      add(items, '2.1', 'rent_payments', payment.amount, payment.paidOn, {
        kind: 'payment',
        tenancyId: payment.tenancyId,
        month: payment.month,
        tenants: tenantOf(payment.tenancyId),
        fromDeposit: payment.fromDeposit === true,
      })
    }
  }

  for (const entry of input.entries) {
    if (!inYear(entry.date)) {
      continue
    }
    const row = CATEGORIES[entry.category].row
    // An improvement is in no row in full: its tenths and acquisition cost
    // come from improvementYear() below.
    if (row !== null) {
      add(items, ROW_OF[row], entry.category, entry.amount, entry.date, {
        kind: 'entry',
        id: entry.id,
        category: entry.category,
        note: entry.note,
      })
    }
  }
  const improvements = improvementYear(
    input.entries,
    ownership,
    holder,
    year,
    today,
  )
  items.push(...improvements.tenths)
  outside.push(...improvements.toAcquisitionCost, ...improvements.remainder)

  for (const depositReturn of input.depositReturns ?? []) {
    if (inYear(depositReturn.returnedOn)) {
      add(
        items,
        '2.4',
        'deposit_damage',
        depositReturn.damageKept,
        depositReturn.returnedOn,
        {
          kind: 'deposit_damage',
          tenancyId: depositReturn.tenancyId,
          tenants: tenantOf(depositReturn.tenancyId),
        },
      )
    }
  }

  const occupied: readonly OccupiedTenancy[] = input.tenancies
  const months = monthsCounted(year, today)
  const treatmentNotSet: Month[] = []
  const vacant: Month[] = []
  const vacantItems: Item[] = []
  for (const month of months) {
    const itemsBefore = items.length
    const first = `${month}-01`
    const charged = chargeMonth(input.charges, input.treatments, month)
    let untreated = false
    for (const charge of charged?.charges ?? []) {
      const source: ItemSource = {
        kind: 'month',
        month,
        id: charge.key,
        name: charge.name,
        ...(charge.oneOff && { oneOff: { note: charge.oneOff.note } }),
      }
      if (charge.kind === 'maintenance_charge') {
        add(items, '2.2', 'maintenance_charge', charge.cents, first, source)
      } else if (charged?.treatment === undefined) {
        untreated ||= charge.cents > 0
      } else if (charged.treatment === 'income_recognised') {
        add(items, '2.3', 'financing_charge', charge.cents, first, source)
      } else {
        add(outside, null, 'financing_charge', charge.cents, first, source)
      }
    }
    if (untreated && shareAt(first) > 0) {
      treatmentNotSet.push(month)
    }
    const used = usageChargesOfMonth(input.usageCharges, occupied, month)
    for (const charge of used?.charges ?? []) {
      add(
        items,
        ROW_OF[USAGE_CHARGE_ROWS[charge.kind]],
        charge.kind,
        charge.cents,
        first,
        {
          kind: 'month',
          month,
          id: charge.id,
          name: charge.description,
          ...(charge.oneOff && { oneOff: { note: charge.oneOff.note } }),
        },
      )
    }
    // Costs of the month in rows 2.2-2.5 at a share above 0: a capitalised or
    // untreated financing charge is in no row, so it makes no month vacant.
    const counted = items
      .slice(itemsBefore)
      .filter((item) => item.row !== null && item.cents > 0)
    if (counted.length > 0 && vacantMonth(input.tenancies, month)) {
      vacant.push(month)
      vacantItems.push(...counted)
    }
  }
  return { months, items, outside, treatmentNotSet, vacant, vacantItems }
}

/**
 * The amounts the flat's form 7H rows are counted from, at the holder's
 * share (openspec: year-summary, "The breakdown of a form 7H row"). Counted
 * in no row: `outside`. Damage kept from deposits is here as its own items,
 * before the cap on the annual repairs.
 */
export function flatItems(
  input: FlatYearInput,
  holder: Holder,
  year: number,
  today: IsoDate,
  options: FlatYearOptions = {},
): { items: Item[]; outside: Item[] } {
  const { items, outside } = collect(input, holder, year, today, options)
  return { items, outside }
}

/** Sums of the items by part, each part rounded once. */
function weigh(items: readonly Item[]): Weighted {
  const weighted = new Weighted()
  for (const item of items) {
    weighted.add(
      item.part,
      item.cents * (item.multiplier ?? 1),
      item.share,
      item.divisor,
    )
  }
  return weighted
}

/** The vacant months' costs by row, each part rounded once; no row of 0. */
function vacantRows(
  items: readonly Item[],
): { row: RowNumber; cents: number }[] {
  return ROW_NUMBERS.flatMap((row) => {
    const own = items.filter((item) => item.row === row)
    const cents = rowOf(
      weigh(own).parts([...new Set(own.map((item) => item.part))]),
    ).cents
    return cents > 0 ? [{ row, cents }] : []
  })
}

/** The flat's year for the user, on `today` (in Finland). */
export function flatYear(
  input: FlatYearInput,
  holder: Holder,
  year: number,
  today: IsoDate,
  options: FlatYearOptions = {},
): FlatYear {
  const { ownership } = input
  const { months, items, outside, treatmentNotSet, vacant, vacantItems } =
    collect(input, holder, year, today)
  // No check when every vacant row rounds to 0 at the share.
  const vacantCosts = vacantRows(vacantItems)
  const rows = Object.fromEntries(
    ROW_NUMBERS.map((row) => {
      const own = items.filter(
        (item) => item.row === row && item.part !== 'deposit_damage',
      )
      return [
        row,
        rowOf(weigh(own).parts([...new Set(own.map((item) => item.part))])),
      ]
    }),
  ) as Record<RowNumber, Row>
  const damage = depositDamage(
    items.filter((item) => item.part === 'deposit_damage'),
    rows['2.4'],
  )
  rows['2.4'] = damage.row
  const capitalised = weigh(
    outside.filter((i) => i.part === 'financing_charge'),
  )
  const improvements = weigh(
    outside.filter(
      (i) => i.part === 'improvement' || i.part === 'improvement_remainder',
    ),
  )

  return {
    propertyId: input.propertyId,
    included: ownedInYear(ownership, holder, year, today),
    rows,
    outside: {
      capitalised: capitalised.cents('financing_charge'),
      improvements: improvements.cents('improvement'),
      improvementRemainder: improvements.cents('improvement_remainder'),
      depositDamage: damage.surplus,
    },
    details: flatDetails(
      input,
      holder,
      year,
      today,
      options.ownDaysOnly === true,
    ),
    checks: [
      ...paymentChecks(input, holder, months, today),
      ...(vacantCosts.length > 0
        ? [{ kind: 'vacant' as const, months: vacant, rows: vacantCosts }]
        : []),
      ...detailsChecks(input.housingCompany),
      ...(treatmentNotSet.length > 0
        ? [{ kind: 'treatment_not_set' as const, months: treatmentNotSet }]
        : []),
      ...shareChanges(ownership, holder, year, today),
      ...improvementsBeforeLetting(input, holder, year),
    ],
  }
}

/**
 * Damage kept from the deposits returned in the year, at the user's share on
 * each return date, rounded once: a negative part of row 2.4, at most the
 * annual repairs part so the row stays at 0 or above. What is over goes
 * outside form 7H as tax-free compensation.
 */
function depositDamage(
  returns: readonly Item[],
  row: Row,
): { row: Row; surplus: number } {
  const compensation = weigh(returns).cents('deposit_damage')
  const repairs =
    row.parts.find((part) => part.key === 'annual_repair')?.cents ?? 0
  const applied = Math.min(compensation, repairs)
  if (applied === 0) {
    return { row, surplus: compensation }
  }
  const parts = [
    ...row.parts,
    { key: 'deposit_damage' as const, cents: -applied },
  ]
  parts.sort((a, b) => PART_ORDER.indexOf(a.key) - PART_ORDER.indexOf(b.key))
  return { row: rowOf(parts), surplus: compensation - applied }
}

/** The tenancies that ran on some day of the year counted. */
function tenanciesInYear(
  tenancies: readonly SummaryTenancy[],
  year: number,
  today: IsoDate,
): SummaryTenancy[] {
  const first = `${String(year)}-01-01`
  const last = lastDayCounted(year, today)
  return tenancies.filter(
    (t) => t.validFrom <= last && (t.validTo === null || t.validTo >= first),
  )
}

/**
 * The runs of days of the year counted on which the holder had a share above
 * 0, in date order. Periods that follow each other are one run.
 */
function holderSpans(
  ownership: readonly Period[],
  holder: Holder,
  year: number,
  today: IsoDate,
): { from: IsoDate; to: IsoDate }[] {
  const first = `${String(year)}-01-01`
  const last = lastDayCounted(year, today)
  const spans: { from: IsoDate; to: IsoDate }[] = []
  const owned = ownership
    .filter((period) => holderShare(period, holder) > 0)
    .sort((a, b) => a.validFrom.localeCompare(b.validFrom))
  for (const period of owned) {
    const from = period.validFrom > first ? period.validFrom : first
    const to =
      period.validTo !== null && period.validTo < last ? period.validTo : last
    if (from > to) {
      continue
    }
    const previous = spans.at(-1)
    if (previous !== undefined && addDays(previous.to, 1) >= from) {
      if (to > previous.to) {
        previous.to = to
      }
    } else {
      spans.push({ from, to })
    }
  }
  return spans
}

function flatDetails(
  input: FlatYearInput,
  holder: Holder,
  year: number,
  today: IsoDate,
  ownDaysOnly: boolean,
): FlatDetails {
  const ran = tenanciesInYear(input.tenancies, year, today)
  const first = `${String(year)}-01-01`
  const end = `${String(year)}-12-31`
  const last = lastDayCounted(year, today)
  const share = shareAtEnd(input.ownership, holder, year, today)
  if (ownDaysOnly) {
    const spans = holderSpans(input.ownership, holder, year, today)
    const pieces = ran
      .flatMap((t) =>
        spans.flatMap((span) => {
          const from = t.validFrom > span.from ? t.validFrom : span.from
          const to =
            t.validTo !== null && t.validTo < span.to ? t.validTo : span.to
          return from <= to ? [{ id: t.id, tenants: t.tenants, from, to }] : []
        }),
      )
      .sort((a, b) => a.from.localeCompare(b.from))
    const tenants = new Set(pieces.map((piece) => piece.id))
    const only = tenants.size === 1 ? pieces[0] : undefined
    const several = tenants.size > 1 || (only?.tenants.length ?? 0) > 1
    return {
      ...input.housingCompany,
      tenant: several
        ? { kind: 'several' }
        : only
          ? { kind: 'one', name: fullName(only.tenants[0]) }
          : { kind: 'none' },
      period:
        pieces.length > 0
          ? {
              from: pieces[0]?.from ?? first,
              to: pieces.reduce(
                (latest, p) => (p.to > latest ? p.to : latest),
                first,
              ),
            }
          : null,
      tenancies: pieces.map(({ tenants, from, to }) => ({
        name: tenantNames(tenants),
        from,
        to,
      })),
      share,
    }
  }
  const only = ran.length === 1 ? ran[0] : undefined
  return {
    ...input.housingCompany,
    tenant:
      ran.length > 1 || (only?.tenants.length ?? 0) > 1
        ? { kind: 'several' }
        : only
          ? { kind: 'one', name: fullName(only.tenants[0]) }
          : { kind: 'none' },
    period: only
      ? {
          from: only.validFrom > first ? only.validFrom : first,
          to: only.validTo !== null && only.validTo < end ? only.validTo : end,
        }
      : ran.length > 1
        ? { from: first, to: end }
        : null,
    tenancies: [...ran]
      .sort((a, b) => a.validFrom.localeCompare(b.validFrom))
      .map((t) => ({
        name: tenantNames(t.tenants),
        from: t.validFrom > first ? t.validFrom : first,
        to: t.validTo !== null && t.validTo < last ? t.validTo : last,
      })),
    share,
  }
}

/** Everyone who had a share above 0 on some day of the year up to today. */
export function ownersInYear(
  ownership: readonly Period[],
  year: number,
  today: IsoDate,
): string[] {
  const ids = new Set(
    ownership.flatMap((period) =>
      period.shares.filter((s) => s.share > 0).map((s) => s.userId),
    ),
  )
  return [...ids].filter((userId) =>
    ownedInYear(ownership, { kind: 'owner', userId }, year, today),
  )
}

/** The holder's share at the end of their ownership in the year. */
export function shareAtEnd(
  ownership: readonly Period[],
  holder: Holder,
  year: number,
  today: IsoDate,
): number {
  const first = `${String(year)}-01-01`
  const last = lastDayCounted(year, today)
  let share = 0
  let end = ''
  for (const period of ownership) {
    const own = holderShare(period, holder)
    const periodEnd =
      period.validTo !== null && period.validTo < last ? period.validTo : last
    if (
      own > 0 &&
      period.validFrom <= last &&
      periodEnd >= first &&
      periodEnd > end
    ) {
      end = periodEnd
      share = own
    }
  }
  return share
}

/** Months not fully paid, in months the user had a share on the first day. */
function paymentChecks(
  input: FlatYearInput,
  holder: Holder,
  months: readonly Month[],
  today: IsoDate,
): Check[] {
  const from = months.at(0)
  const to = months.at(-1)
  if (from === undefined || to === undefined) {
    return []
  }
  const rows = rentMonths({
    tenancies: input.tenancies,
    payments: input.payments,
    from,
    to,
    today,
  })
    .filter((row) => shareOn(input.ownership, holder, `${row.month}-01`) > 0)
    .reverse()
  // Two tenancies in one month give two rows: name the month once, and a
  // partly paid month with what is missing from both.
  const unpaid = [
    ...new Set(
      rows.filter((row) => row.status.kind === 'late').map((row) => row.month),
    ),
  ]
  const missing = new Map<Month, number>()
  for (const row of rows) {
    if (row.status.kind === 'partly_paid') {
      missing.set(row.month, (missing.get(row.month) ?? 0) + row.status.missing)
    }
  }
  const partly = [...missing].map(([month, cents]) => ({
    month,
    missing: cents,
  }))
  return [
    ...(unpaid.length > 0 ? [{ kind: 'unpaid' as const, months: unpaid }] : []),
    ...(partly.length > 0
      ? [{ kind: 'partly_paid' as const, months: partly }]
      : []),
  ]
}

/**
 * The year's improvements with the ten-year deduction dated before the
 * flat's first tenancy, or in a flat with none, on a day with the holder's
 * share: made before letting, they go to the acquisition cost (openspec:
 * year-summary, "Checks in the year summary"). Changes no figure.
 */
function improvementsBeforeLetting(
  input: FlatYearInput,
  holder: Holder,
  year: number,
): Check[] {
  const firstLet = input.tenancies.reduce<IsoDate | null>(
    (first, t) => (first === null || t.validFrom < first ? t.validFrom : first),
    null,
  )
  const found = input.entries
    .filter(
      (entry) =>
        deductionOf(entry) === 'ten_year' &&
        entry.date.startsWith(`${String(year)}-`) &&
        (firstLet === null || entry.date < firstLet) &&
        shareOn(input.ownership, holder, entry.date) > 0,
    )
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(({ id, date, note }) => ({ id, date, note }))
  return found.length > 0
    ? [{ kind: 'improvement_before_letting', entries: found }]
    : []
}

function detailsChecks(company: HousingCompany): Check[] {
  const missing: HousingDetail[] = [
    ...(company.name ? [] : ['name' as const]),
    ...(company.businessId ? [] : ['business_id' as const]),
    ...(company.apartmentNumber ? [] : ['apartment_number' as const]),
  ]
  return missing.length > 0 ? [{ kind: 'details_missing', missing }] : []
}

/**
 * The days in the year the user's share changed: bought, sold or split
 * anew. A share starting during the year changes from 0.
 */
function shareChanges(
  ownership: readonly Period[],
  holder: Holder,
  year: number,
  today: IsoDate,
): Check[] {
  // The sum of all owners' shares doesn't change when owners do.
  if (holder.kind === 'whole') {
    return []
  }
  const first = `${String(year)}-01-01`
  const last = lastDayCounted(year, today)
  const sorted = [...ownership].sort((a, b) =>
    a.validFrom.localeCompare(b.validFrom),
  )
  const own = (period: Period) => holderShare(period, holder)
  return sorted.flatMap((period, i) => {
    if (period.validFrom <= first || period.validFrom > last) {
      return []
    }
    const from = i === 0 ? 0 : own(sorted[i - 1])
    const to = own(period)
    return from !== to
      ? [{ kind: 'share_changed' as const, on: period.validFrom, from, to }]
      : []
  })
}

/** The years from the holder's first share above 0 up to the current year. */
export function summaryYears(
  ownership: readonly Period[],
  holder: Holder,
  today: IsoDate,
): number[] {
  const starts = ownership
    .filter(
      (period) => period.validFrom <= today && holderShare(period, holder) > 0,
    )
    .map((period) => Number(period.validFrom.slice(0, 4)))
  if (starts.length === 0) {
    return []
  }
  const current = Number(today.slice(0, 4))
  const first = Math.min(...starts)
  return Array.from({ length: current - first + 1 }, (_, i) => first + i)
}

/**
 * The year to open: the previous year from January to June, the current year
 * from July, within the years; before the first of them, the first.
 */
export function openingYear(years: readonly number[], today: IsoDate): number {
  const current = Number(today.slice(0, 4))
  const wanted = Number(today.slice(5, 7)) <= 6 ? current - 1 : current
  return clampYear(years, wanted)
}

/** The nearest year in the range; the year itself when there is no range. */
export function clampYear(years: readonly number[], year: number): number {
  const first = years.at(0)
  const last = years.at(-1)
  if (first === undefined || last === undefined) {
    return year
  }
  return Math.min(Math.max(year, first), last)
}
