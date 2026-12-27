// What the charge invoice card shows (openspec: charge-invoice-reading, "The
// charge invoice card"): whether it is offered, the stored reading and the
// suggestion computed from it and the flat's charges as they are now. The
// flat is loaded with a fixed number of queries.
import type { PlanRepository } from '#/features/plus/plan.repository.server'
import type { OwnershipRepository } from '#/features/ownership/ownership.repository.server'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import type { ReadingChoiceRepository } from '#/features/receipt-reading/reading-choice.repository.server'
import type { RecurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import type { SharingRepository } from '#/features/sharing/sharing.repository.server'
import type { TenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { occupiedTenancies } from '#/features/usage-charges/usage-charges.server'
import type { UsageChargeRepository } from '#/features/usage-charges/usage-charge.repository.server'
import { MAX_READING_BYTES } from '#/lib/receipt-reading'
import type { Ai } from '#/server/ai/ai'
import type { AllowanceDeps } from '#/server/ai/allowance'
import type { FileStorage } from '#/server/files/storage'
import type { Db } from '#/server/platform/db.server'
import type { ChangeRepository } from '#/features/change-history/change.repository.server'
import type { ChangeNotifier } from '#/features/change-history/record.server'
import { compareWithFlat, type Comparison } from './comparison'
import type { ChargeLabels } from './labels'
import type { ReadingRepository } from './reading.repository.server'
import {
  hash,
  suggestChanges,
  type FlatForSuggestion,
  type Suggestion,
} from './suggest'
import type { StoredReading } from './stored-reading'
import { treatmentSuggestion, type TreatmentSuggestion } from './treatment'
import type { DocumentCategory, FinancingTreatment } from '#/server/db/schema'
import { canReadAgain } from './pages'
import type { Period } from '#/features/recurring-amounts/periods'

/** Everything the charge invoice reading's server parts depend on. */
export interface ChargeInvoiceDeps extends AllowanceDeps {
  db: Db
  sharing: SharingRepository
  plans: PlanRepository
  choice: ReadingChoiceRepository
  readings: ReadingRepository
  recurring: RecurringAmountRepository
  usage: UsageChargeRepository
  tenancies: TenancyRepository
  properties: PropertyRepository
  ownership: OwnershipRepository
  storage: FileStorage
  changes: ChangeRepository
  /** Tells the others of a recorded change (openspec: change-notifications). */
  notify: ChangeNotifier
  /** `undefined` when AI is off. */
  ai: Ai | undefined
}

export type { ChargeLabels } from './labels'

export type ChargeInvoiceView =
  | { ok: false; reason: 'property_not_found' | 'document_not_found' }
  /** No card: another kind of document, no right to record, or AI off. */
  | { ok: true; card: 'none' }
  /** The Plus line: no one's Plus covers the flat. */
  | { ok: true; card: 'plus' }
  /** No reading yet: the button, or the switch when reading is off. */
  | {
      ok: true
      card: 'unread'
      readingOn: boolean
      /** The file is over the size that is read: the card says so, with no button. */
      tooLarge: boolean
    }
  | {
      ok: true
      card: 'read'
      reading: StoredReading
      /** Tells the correction page's save which reading it corrects. */
      version: string
      pages: number
      /** The pages the reading asked for; null for one stored before. */
      pagesAsked: number | null
      /** The document's category, the user's or the reading's. */
      category: DocumentCategory | null
      /** *Lue tekoälyllä uudelleen* is offered ("Reading a housing company paper again"). */
      canReadAgain: boolean
      /** The correction page was saved. */
      reviewed: boolean
      suggestion: Suggestion
      /** The invoice's lines against the flat's charges, for wide screens. */
      comparisons: Comparison[]
      /** What the document says of the financing charges' treatment, if it does. */
      treatment: TreatmentSuggestion | undefined
      labels: ChargeLabels
    }

/** The flat as the suggestion is computed against it, with its labels. */
export async function loadFlat(
  deps: ChargeInvoiceDeps,
  propertyId: string,
): Promise<
  | {
      flat: FlatForSuggestion
      labels: ChargeLabels
      treatments: Period<FinancingTreatment>[]
    }
  | undefined
> {
  const [property, history, amounts, usage, tenancies, names] =
    await Promise.all([
      deps.properties.findForUser(deps.userId, propertyId),
      deps.ownership.history(propertyId),
      deps.recurring.forProperty(propertyId),
      deps.usage.forProperty(propertyId),
      occupiedTenancies(deps.tenancies, propertyId),
      deps.readings.names.forProperty(propertyId),
    ])
  if (!property) {
    return undefined
  }
  return {
    flat: {
      apartmentNumber: property.apartmentNumber ?? null,
      housingCompany: property.housingCompanyName ?? null,
      ownedFrom: history.periods.at(-1)?.validFrom ?? null,
      maintenance: amounts.amounts.maintenance_charge,
      maintenanceExceptions: amounts.exceptions.maintenance ?? [],
      financing: amounts.financingCharges,
      usage: usage.map((charge) => ({
        id: charge.id,
        kind: charge.kind,
        basis: charge.basis,
        description: charge.description,
        periods: charge.periods,
      })),
      tenancies,
      names,
    },
    treatments: amounts.treatments,
    labels: {
      financing: amounts.financingCharges.map(({ id, name }) => ({ id, name })),
      usage: usage.map(({ id, kind, basis, description }) => ({
        id,
        kind,
        basis,
        description,
      })),
    },
  }
}

/** Whether the card is offered, and what it shows. */
export async function getChargeInvoice(
  deps: ChargeInvoiceDeps,
  propertyId: string,
  documentId: string,
): Promise<ChargeInvoiceView> {
  const [access, document] = await Promise.all([
    deps.sharing.recordingAccess(deps.userId, propertyId),
    deps.readings.document(documentId),
  ])
  if (!access) {
    return { ok: false, reason: 'property_not_found' }
  }
  if (document?.propertyId !== propertyId) {
    return { ok: false, reason: 'document_not_found' }
  }
  // A read document of another kind keeps its reading but has no card.
  if (document.kind !== 'housing_company' || !access.canRecord || !deps.ai) {
    return { ok: true, card: 'none' }
  }
  if (!(await deps.plans.isCovered(propertyId))) {
    return { ok: true, card: 'plus' }
  }
  const stored = await deps.readings.find(documentId)
  if (!stored) {
    return {
      ok: true,
      card: 'unread',
      readingOn: await deps.choice.isOn(deps.userId),
      tooLarge: document.size > MAX_READING_BYTES,
    }
  }
  const loaded = await loadFlat(deps, propertyId)
  if (!loaded) {
    return { ok: false, reason: 'property_not_found' }
  }
  const reviewed = stored.reviewedAt !== null
  const suggestion = suggestChanges(stored.reading, loaded.flat, { reviewed })
  return {
    ok: true,
    card: 'read',
    reading: stored.reading,
    version: hash(stored.stored),
    pages: stored.pages,
    pagesAsked: stored.pagesAsked,
    category: document.category,
    canReadAgain: canReadAgain(stored),
    reviewed,
    suggestion,
    comparisons: compareWithFlat(stored.reading, loaded.flat, suggestion),
    treatment: treatmentSuggestion(stored.reading.treatment, {
      treatments: loaded.treatments,
      ownedFrom: loaded.flat.ownedFrom,
    }),
    labels: loaded.labels,
  }
}

/**
 * Whether the add form offers the reading for the flat (the user may record,
 * Plus covers it and AI is on) and the user's choice to have documents read
 * ("Choosing whether charge invoices are read"). Never an error: the form is
 * just without the switch.
 */
export async function getReadingOffer(
  deps: ChargeInvoiceDeps,
  propertyId: string,
): Promise<{ offered: boolean; on: boolean }> {
  const access = await deps.sharing.recordingAccess(deps.userId, propertyId)
  if (
    !deps.ai ||
    !access?.canRecord ||
    !(await deps.plans.isCovered(propertyId))
  ) {
    return { offered: false, on: false }
  }
  return { offered: true, on: await deps.choice.isOn(deps.userId) }
}
