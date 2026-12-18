// Rent invoices: the logic behind the server functions in functions.ts, with
// its dependencies passed in so Workers tests can drive it (openspec:
// rent-invoices). The account, the holder's name and the reference are
// personal data and are never logged.
import {
  recordChange,
  type ChangeNotifier,
} from '#/features/change-history/record.server'
import type { ChangeRepository } from '#/features/change-history/change.repository.server'
import type { PlanRepository } from '#/features/plus/plan.repository.server'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import { monthOf } from '#/features/recurring-amounts/periods'
import {
  expectedRent,
  rentDueDate,
  tenancyMonths,
  type RentPart,
} from '#/features/rent-payments/status'
import type { SharingRepository } from '#/features/sharing/sharing.repository.server'
import { currentTenancy } from '#/features/tenancies/status'
import type { TenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { addMonths, isoDateInFinland, type IsoDate } from '#/lib/dates'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import type { ChargeKind, PropertyRole } from '#/server/db/schema'
import type { Logger } from '#/server/log/log'
import { referenceOf, rfOf } from './reference'

export interface RentInvoiceDeps {
  /** The signed-in user. */
  userId: string
  tenancies: Pick<
    TenancyRepository,
    | 'forProperty'
    | 'get'
    | 'periodsOf'
    | 'rentAccount'
    | 'latestRentAccount'
    | 'setRentAccount'
  >
  sharing: Pick<SharingRepository, 'recordingAccess'>
  properties: Pick<PropertyRepository, 'findForUser'>
  plans: Pick<PlanRepository, 'isCovered'>
  log: Logger
  changes: ChangeRepository
  notify: ChangeNotifier
  now: () => Date
  /** The 8 digits of a new reference, the first not zero. */
  randomBase: () => string
}

interface Failure<R extends FieldReason | AlertReason = AlertReason> {
  ok: false
  reason: R
}

const fail = <R extends FieldReason | AlertReason>(reason: R): Failure<R> => ({
  ok: false,
  reason,
})
const notFound = fail('property_not_found')
const tenancyNotFound = fail('tenancy_not_found')
const ownerOnly = fail('sharing_owner_only')
const noPlus = fail('rent_invoice_no_plus')

/** How many references are drawn before a save gives up: nine collisions in a row is a bug. */
const DRAWS = 5

type Need = 'owner' | 'recording'

/**
 * The user's access for the rent account or the invoice: the flat exists for
 * them, a Plus covers it, and they are an owner (or, for `recording`, a
 * member with recording rights); otherwise the reason.
 */
async function access(
  deps: RentInvoiceDeps,
  propertyId: string,
  need: Need,
): Promise<{ ok: true; role: PropertyRole; recording: boolean } | Failure> {
  const found = await deps.sharing.recordingAccess(deps.userId, propertyId)
  if (!found) {
    return notFound
  }
  if (!(await deps.plans.isCovered(propertyId))) {
    return noPlus
  }
  if (found.role !== 'owner' && (need === 'owner' || !found.recording)) {
    return ownerOnly
  }
  return { ok: true, role: found.role, recording: found.recording }
}

/** What the Tenancy page's card shows (openspec: "The rent invoice card on the tenancy page"). */
export interface RentInvoiceCard {
  tenancyId: string
  /** Some owner's Plus covers the flat. Without it nothing below is given. */
  covered: boolean
  /** The user may set the account: an owner. */
  canEdit: boolean
  /** The user may download invoices: an owner or a member with recording rights. */
  canDownload: boolean
  account: {
    iban: string
    holder: string
    reference: string
    /** The international form, computed. */
    rf: string
  } | null
  /** The account of the flat's latest other tenancy, for the form to start from. */
  latest: { iban: string; holder: string } | null
}

/**
 * The card for the flat's current tenancy: null when the flat has none, or
 * `property_not_found` without access.
 */
export async function getRentInvoiceCard(
  deps: RentInvoiceDeps,
  propertyId: string,
): Promise<{ ok: true; card: RentInvoiceCard | null } | typeof notFound> {
  const found = await deps.sharing.recordingAccess(deps.userId, propertyId)
  if (!found) {
    return notFound
  }
  const today = isoDateInFinland(deps.now())
  const current = currentTenancy(
    await deps.tenancies.forProperty(propertyId),
    today,
  )
  if (!current) {
    return { ok: true, card: null }
  }
  const covered = await deps.plans.isCovered(propertyId)
  if (!covered) {
    return {
      ok: true,
      card: {
        tenancyId: current.id,
        covered: false,
        canEdit: false,
        canDownload: false,
        account: null,
        latest: null,
      },
    }
  }
  const owner = found.role === 'owner'
  const stored = await deps.tenancies.rentAccount(current.id)
  const account =
    stored?.reference == null
      ? null
      : {
          iban: stored.iban,
          holder: stored.holder,
          reference: stored.reference,
          rf: rfOf(stored.reference),
        }
  return {
    ok: true,
    card: {
      tenancyId: current.id,
      covered: true,
      canEdit: owner,
      canDownload: owner || found.recording,
      account,
      latest:
        owner && account === null
          ? await deps.tenancies.latestRentAccount(propertyId, current.id)
          : null,
    },
  }
}

/**
 * Saves a tenancy's rent account, and gives the tenancy its reference the
 * first time. Owners only, on a flat Plus covers.
 */
export async function setRentAccount(
  deps: RentInvoiceDeps,
  propertyId: string,
  tenancyId: string,
  account: { iban: string; holder: string },
): Promise<{ ok: true } | Failure<FieldReason | AlertReason>> {
  const allowed = await access(deps, propertyId, 'owner')
  if (!allowed.ok) {
    return allowed
  }
  const tenancy = await deps.tenancies.get(tenancyId)
  if (tenancy?.propertyId !== propertyId) {
    return tenancyNotFound
  }
  for (let draw = 0; draw < DRAWS; draw += 1) {
    const result = await deps.tenancies.setRentAccount({
      actorId: deps.userId,
      propertyId,
      tenancyId,
      iban: account.iban,
      holder: account.holder,
      candidate: referenceOf(deps.randomBase()),
      now: deps.now(),
    })
    if (result.result === 'reference_taken') {
      deps.log.warn('rent_invoice.reference_redrawn', { tenancyId })
      continue
    }
    if (result.result === 'not_applied') {
      // The role or the plan changed since the check above.
      const again = await access(deps, propertyId, 'owner')
      return again.ok ? tenancyNotFound : again
    }
    await recordChange(deps, 'tenancy.rent_account_set', {
      subjectId: tenancyId,
      propertyId,
      tenancyId,
    })
    return { ok: true }
  }
  throw new Error('No free reference number after several draws')
}

/** A part of a month's rent, without a one-off rent's note (it isn't printed). */
export type InvoicePart =
  | { type: 'rent'; amount: number }
  | {
      type: 'fee'
      kind: ChargeKind
      description: string | null
      /** The month's occupants for a per-occupant fee, else null. */
      persons: number | null
      /** Cents per month or per occupant per month. */
      perUnit: number
      amount: number
    }

export interface InvoiceMonth {
  /** `YYYY-MM`. */
  month: string
  dueDate: IsoDate
  /** Cents. */
  total: number
  parts: InvoicePart[]
}

/** What the invoice and the schedule are drawn from. */
export interface RentInvoiceData {
  ok: true
  /** Today in Finland. */
  today: IsoDate
  tenantName: string
  address: { streetAddress: string; postcode: string; city: string }
  payee: { iban: string; holder: string }
  /** The creditor reference, digits. */
  reference: string
  /** The months with an expected rent: from the tenancy's start to twelve months after this one, cut at its end. */
  months: InvoiceMonth[]
}

const invoicePart = (part: RentPart): InvoicePart =>
  part.type === 'rent'
    ? { type: 'rent', amount: part.amount }
    : {
        type: 'fee',
        kind: part.kind,
        description: part.description,
        persons: part.persons,
        perUnit: part.perUnit,
        amount: part.amount,
      }

/**
 * The data of a tenancy's invoices, for owners and members with recording
 * rights of a flat Plus covers.
 */
export async function getRentInvoiceData(
  deps: RentInvoiceDeps,
  propertyId: string,
  tenancyId: string,
): Promise<RentInvoiceData | Failure> {
  const allowed = await access(deps, propertyId, 'recording')
  if (!allowed.ok) {
    return allowed
  }
  const tenancy = await deps.tenancies.get(tenancyId)
  if (tenancy?.propertyId !== propertyId) {
    return tenancyNotFound
  }
  const [stored, property, periods] = await Promise.all([
    deps.tenancies.rentAccount(tenancyId),
    deps.properties.findForUser(deps.userId, propertyId),
    deps.tenancies.periodsOf(tenancyId),
  ])
  if (!property) {
    return notFound
  }
  if (stored?.reference == null) {
    return fail('rent_account_missing')
  }
  const today = isoDateInFinland(deps.now())
  const months: InvoiceMonth[] = []
  for (const month of tenancyMonths(
    tenancy,
    monthOf(tenancy.validFrom),
    addMonths(monthOf(today), 12),
  )) {
    const expected = expectedRent({ ...periods, ...tenancy }, tenancy, month)
    if (expected) {
      months.push({
        month,
        dueDate: rentDueDate(tenancy, month),
        total: expected.total,
        parts: expected.parts.map(invoicePart),
      })
    }
  }
  return {
    ok: true,
    today,
    tenantName: tenancy.tenantName,
    address: {
      streetAddress: property.streetAddress,
      postcode: property.postcode,
      city: property.city,
    },
    payee: { iban: stored.iban, holder: stored.holder },
    reference: stored.reference,
    months,
  }
}
