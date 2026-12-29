// What needs the user's attention across their flats (openspec: attention).
// Pure: one function over loaded data, as the reminders and the year summary
// are, so it runs in Vitest with no database. It reuses the rules the pages
// use (`rentMonths`, `pendingReturns`, `neverHadCharges`, `chargeMonth`), so
// an item and the page it opens can't disagree (design.md, decision 2).
import { addDays, addMonths, type IsoDate } from '#/lib/dates'
import type { Tenant } from '#/lib/tenant-names'
import { pendingReturns, returnDeadline } from '#/features/deposits/deposit'
import { canRecordIn, type FlatStanding } from '#/features/plus/standing'
import {
  chargeMonth,
  neverHadCharges,
  type ChargePeriods,
} from '#/features/recurring-amounts/charges'
import {
  monthOf,
  type Month,
  type Period,
} from '#/features/recurring-amounts/periods'
import {
  rentMonths,
  type PaymentOfMonth,
  type TenancyWithAmounts,
} from '#/features/rent-payments/status'
import type { FinancingTreatment } from '#/server/db/schema'
import { TENANCY_ENDING_DAYS } from '#/features/reminders/limits'

/** The most rows listed one by one: with more items, a kind is grouped. */
export const ATTENTION_ROWS_SHOWN = 5

/** The housing company details form 7H asks for. */
export type HousingDetail = 'name' | 'business_id' | 'apartment_number'

/** A tenancy with its periods, as the list reads it. */
export type AttentionTenancy = TenancyWithAmounts & {
  tenants: Tenant[]
  /** Null while the contract isn't made. */
  contractMade: IsoDate | null
  deposit?: number | null
}

/** A flat's data for the list, with the user's standing on it. */
export interface AttentionFlat {
  id: string
  streetAddress: string
  /** The user has archived the flat. */
  archived: boolean
  standing: FlatStanding
  housingCompany: {
    name: string | null
    businessId: string | null
    apartmentNumber: string | null
  }
  tenancies: readonly AttentionTenancy[]
  payments: readonly PaymentOfMonth[]
  charges: ChargePeriods
  treatments: readonly Period<FinancingTreatment>[]
  /** The first day of the flat's first ownership period. */
  ownedFrom: IsoDate | null
  /** Ids of the tenancies whose deposit return is recorded. */
  returned: ReadonlySet<string>
}

export interface AttentionInput {
  today: IsoDate
  /** The language the street addresses are put in order by. */
  locale: string
  flats: readonly AttentionFlat[]
}

/** The kinds of item, in the order they are listed. */
export const ATTENTION_KINDS = [
  'deposit_return',
  'rent_unpaid',
  'tenancy_ending',
  'contract_not_made',
  'charges_missing',
  'treatment_not_set',
  'housing_details_missing',
] as const

export type AttentionKind = (typeof ATTENTION_KINDS)[number]

interface Named {
  propertyId: string
  streetAddress: string
}

export type AttentionItem = Named &
  (
    | {
        kind: 'deposit_return'
        tenancyId: string
        tenants: Tenant[]
        lastRentDay: IsoDate
        deadline: IsoDate
      }
    | {
        kind: 'rent_unpaid'
        tenancyId: string
        tenants: Tenant[]
        /** The unpaid months, oldest first. */
        months: Month[]
        /** Cents missing in all of them. */
        missing: number
        /** The due date of the oldest month. */
        dueDate: IsoDate
      }
    | {
        kind: 'tenancy_ending'
        tenancyId: string
        tenants: Tenant[]
        lastRentDay: IsoDate
      }
    | {
        kind: 'contract_not_made'
        tenancyId: string
        tenants: Tenant[]
        /** The tenancy's first day. */
        start: IsoDate
      }
    | { kind: 'charges_missing' }
    | {
        kind: 'treatment_not_set'
        /** The months with a financing charge and no treatment, oldest first. */
        months: Month[]
      }
    | { kind: 'housing_details_missing'; missing: HousingDetail[] }
  )

/** The day an item is ordered by within its kind; '' for the kinds without. */
function dateOf(item: AttentionItem): string {
  switch (item.kind) {
    case 'deposit_return':
      return item.deadline
    case 'rent_unpaid':
      return item.dueDate
    case 'tenancy_ending':
      return item.lastRentDay
    case 'contract_not_made':
      return item.start
    case 'charges_missing':
    case 'treatment_not_set':
    case 'housing_details_missing':
      return ''
  }
}

/** The previous year's January: the years whose tax figures are still open. */
function firstMonth(today: IsoDate): Month {
  return `${String(Number(today.slice(0, 4)) - 1)}-01`
}

function depositItems(flat: AttentionFlat, today: IsoDate): AttentionItem[] {
  return pendingReturns(flat.tenancies, flat.returned, today).flatMap(
    (tenancy) => {
      if (tenancy.validTo === null) {
        return []
      }
      return [
        {
          kind: 'deposit_return' as const,
          propertyId: flat.id,
          streetAddress: flat.streetAddress,
          tenancyId: tenancy.id,
          tenants: tenancy.tenants,
          lastRentDay: tenancy.validTo,
          deadline: returnDeadline(tenancy.validTo),
        },
      ]
    },
  )
}

function rentItems(flat: AttentionFlat, today: IsoDate): AttentionItem[] {
  const unpaid = rentMonths({
    tenancies: flat.tenancies,
    payments: flat.payments,
    from: firstMonth(today),
    to: monthOf(today),
    today,
  }).filter(
    (row) =>
      today > row.dueDate &&
      (row.status.kind === 'late' || row.status.kind === 'partly_paid') &&
      row.missing !== undefined,
  )
  // `rentMonths` is newest first: reversed, each tenancy's months are oldest first.
  const byTenancy = new Map<string, typeof unpaid>()
  for (const row of unpaid.reverse()) {
    byTenancy.set(row.tenancy.id, [
      ...(byTenancy.get(row.tenancy.id) ?? []),
      row,
    ])
  }
  return [...byTenancy.values()].map((rows) => ({
    kind: 'rent_unpaid' as const,
    propertyId: flat.id,
    streetAddress: flat.streetAddress,
    tenancyId: rows[0].tenancy.id,
    tenants: rows[0].tenancy.tenants,
    months: rows.map((row) => row.month),
    missing: rows.reduce((sum, row) => sum + (row.missing ?? 0), 0),
    dueDate: rows[0].dueDate,
  }))
}

function endingItems(flat: AttentionFlat, today: IsoDate): AttentionItem[] {
  return flat.tenancies.flatMap((tenancy) => {
    const last = tenancy.validTo
    if (
      last === null ||
      last < today ||
      today < addDays(last, -TENANCY_ENDING_DAYS) ||
      flat.tenancies.some((other) => other.validFrom > last)
    ) {
      return []
    }
    return [
      {
        kind: 'tenancy_ending' as const,
        propertyId: flat.id,
        streetAddress: flat.streetAddress,
        tenancyId: tenancy.id,
        tenants: tenancy.tenants,
        lastRentDay: last,
      },
    ]
  })
}

/** From the day after the start until the last day of the tenancy. */
function contractItems(flat: AttentionFlat, today: IsoDate): AttentionItem[] {
  return flat.tenancies
    .filter(
      ({ contractMade, validFrom, validTo }) =>
        contractMade === null &&
        validFrom < today &&
        (validTo === null || today <= validTo),
    )
    .map((tenancy) => ({
      kind: 'contract_not_made' as const,
      propertyId: flat.id,
      streetAddress: flat.streetAddress,
      tenancyId: tenancy.id,
      tenants: tenancy.tenants,
      start: tenancy.validFrom,
    }))
}

/**
 * The months from the first one to today that have a financing charge and no
 * treatment, oldest first. A month before the ownership can't be given a
 * treatment, so it doesn't count.
 */
function untreatedMonths(flat: AttentionFlat, today: IsoDate): Month[] {
  const last = monthOf(today)
  const open = firstMonth(today)
  const owned = flat.ownedFrom === null ? open : monthOf(flat.ownedFrom)
  const months: Month[] = []
  for (
    let month = owned > open ? owned : open;
    month <= last;
    month = addMonths(month, 1)
  ) {
    const charged = chargeMonth(flat.charges, flat.treatments, month)
    if (
      charged?.treatment === undefined &&
      charged?.charges.some(
        (charge) => charge.kind === 'financing_charge' && charge.cents > 0,
      )
    ) {
      months.push(month)
    }
  }
  return months
}

function detailItems(flat: AttentionFlat, today: IsoDate): AttentionItem[] {
  const named = { propertyId: flat.id, streetAddress: flat.streetAddress }
  const items: AttentionItem[] = []
  if (neverHadCharges(flat.charges)) {
    items.push({ ...named, kind: 'charges_missing' })
  }
  const untreated = untreatedMonths(flat, today)
  if (untreated.length > 0) {
    items.push({ ...named, kind: 'treatment_not_set', months: untreated })
  }
  const { name, businessId, apartmentNumber } = flat.housingCompany
  const missing: HousingDetail[] = [
    ...(name ? [] : ['name' as const]),
    ...(businessId ? [] : ['business_id' as const]),
    ...(apartmentNumber ? [] : ['apartment_number' as const]),
  ]
  if (missing.length > 0) {
    items.push({ ...named, kind: 'housing_details_missing', missing })
  }
  return items
}

/**
 * What needs attention on `today`, most urgent first: by kind, then date,
 * then street address. Only the flats the user hasn't archived and may record
 * on count.
 */
export function attentionItems(input: AttentionInput): AttentionItem[] {
  const { today } = input
  const items = input.flats
    .filter((flat) => !flat.archived && canRecordIn(flat.standing))
    .flatMap((flat) => [
      ...depositItems(flat, today),
      ...rentItems(flat, today),
      ...endingItems(flat, today),
      ...contractItems(flat, today),
      ...detailItems(flat, today),
    ])
  const collator = new Intl.Collator(input.locale, { numeric: true })
  return items.sort(
    (a, b) =>
      ATTENTION_KINDS.indexOf(a.kind) - ATTENTION_KINDS.indexOf(b.kind) ||
      dateOf(a).localeCompare(dateOf(b)) ||
      collator.compare(a.streetAddress, b.streetAddress) ||
      a.propertyId.localeCompare(b.propertyId),
  )
}

/** A row of the list: an item, or the items of a kind on several flats. */
export type AttentionRow =
  | { type: 'item'; item: AttentionItem }
  | {
      type: 'group'
      kind: AttentionKind
      /** How many flats the items are on. */
      flats: number
      items: AttentionItem[]
    }

/**
 * The rows of the list: every item alone while there are at most
 * `ATTENTION_ROWS_SHOWN`, else one row for each kind found on two flats or
 * more, at the place of its first item.
 */
export function attentionRows(items: readonly AttentionItem[]): AttentionRow[] {
  if (items.length <= ATTENTION_ROWS_SHOWN) {
    return items.map((item) => ({ type: 'item', item }))
  }
  const flatsOf = new Map<AttentionKind, Set<string>>()
  for (const item of items) {
    const flats = flatsOf.get(item.kind) ?? new Set<string>()
    flats.add(item.propertyId)
    flatsOf.set(item.kind, flats)
  }
  const rows: AttentionRow[] = []
  const grouped = new Set<AttentionKind>()
  for (const item of items) {
    const flats = flatsOf.get(item.kind)?.size ?? 0
    if (flats < 2) {
      rows.push({ type: 'item', item })
    } else if (!grouped.has(item.kind)) {
      grouped.add(item.kind)
      rows.push({
        type: 'group',
        kind: item.kind,
        flats,
        items: items.filter((other) => other.kind === item.kind),
      })
    }
  }
  return rows
}

/** The path in the app where an item's matter is handled. */
export function attentionPath(item: AttentionItem): string {
  const flat = `/properties/${item.propertyId}`
  switch (item.kind) {
    case 'deposit_return':
      return `${flat}/tenancy/${item.tenancyId}/deposit`
    case 'rent_unpaid':
      return item.months.length === 1
        ? `${flat}/rent/${item.tenancyId}/${item.months[0]}`
        : `${flat}/rent?year=${item.months[0].slice(0, 4)}`
    case 'tenancy_ending':
    case 'contract_not_made':
      return `${flat}/tenancy`
    case 'charges_missing':
      return `${flat}/amounts`
    case 'treatment_not_set':
      return `${flat}/amounts/treatment?from=${item.months[0]}-01`
    case 'housing_details_missing':
      return `${flat}/edit`
  }
}
