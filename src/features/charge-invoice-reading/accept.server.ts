// Accepting a charge invoice's changes (openspec: charge-invoice-reading,
// "Accepting a charge invoice's changes"; design decision 10): every change of
// the suggestion in one atomic batch, each with the guards of setting it by
// hand, and recorded as one change of the flat with the document as its
// record.
import { recordChange } from '#/features/change-history/record.server'
import { missed, recordOnFlat } from '#/features/plus/recording.server'
import type { IsoDate } from '#/lib/dates'
import { atomicBatch, type Statement } from '#/server/platform/db.server'
import type { Change } from './suggest'
import { suggestChanges, withCreatedCharges } from './suggest'
import { loadFlat, type ChargeInvoiceDeps } from './view.server'

const documentNotFound = { ok: false, reason: 'document_not_found' } as const
const suggestionChanged = {
  ok: false,
  reason: 'charge_invoice_changed',
} as const
const blocked = { ok: false, reason: 'charge_invoice_blocked' } as const
const changedMeanwhile = { ok: false, reason: 'amount_changed' } as const

export interface AcceptInput {
  propertyId: string
  documentId: string
  /** The key of the suggestion the user saw. */
  key: string
}

export type AcceptResult =
  | {
      ok: true
      /** The changes that were stored. */
      changes: number
      /** The changes whose charge changed meanwhile and were left. */
      missed: number
    }
  | {
      ok: false
      reason:
        | typeof documentNotFound.reason
        | typeof suggestionChanged.reason
        | typeof blocked.reason
        | typeof changedMeanwhile.reason
        | 'property_not_found'
        | 'sharing_owner_only'
        | 'flat_read_only'
    }

export async function acceptChargeInvoice(
  deps: ChargeInvoiceDeps,
  input: AcceptInput,
): Promise<AcceptResult> {
  const { propertyId, documentId } = input
  return recordOnFlat<
    | { ok: true; changes: number; missed: number }
    | typeof documentNotFound
    | typeof suggestionChanged
    | typeof blocked,
    typeof changedMeanwhile
  >(deps, propertyId, async () => {
    const [document, stored, loaded] = await Promise.all([
      deps.readings.document(documentId),
      deps.readings.find(documentId),
      loadFlat(deps, propertyId),
    ])
    if (
      document?.propertyId !== propertyId ||
      document.kind !== 'housing_company' ||
      !stored ||
      !loaded
    ) {
      return documentNotFound
    }
    const suggestion = suggestChanges(stored.reading, loaded.flat, {
      reviewed: stored.reviewedAt !== null,
    })
    if (suggestion.key !== input.key) {
      return suggestionChanged
    }
    if (suggestion.blocking.length > 0) {
      return blocked
    }
    if (suggestion.changes.length === 0 && suggestion.remembered.length === 0) {
      return { ok: true, changes: 0, missed: 0 }
    }

    const actorId = deps.userId
    const { recurring, usage } = deps
    // A new charge gets its real id now; the suggestion names it `new:<n>`.
    const real = new Map<string, string>()
    const idOf = (id: string) => real.get(id) ?? id
    const created = { financing: [] as string[], usage: [] as string[] }
    // A new charge has no latest period to guard it: it is stored only while
    // the reading is the one the suggestion came from. The batch then points
    // the reading's lines at the new charges, so of two accepts at the same
    // moment only one creates them.
    const whileUnchanged = deps.readings.unchanged(documentId, stored.stored)
    // The latest period's start of each sequence as the batch leaves it, which
    // is what each statement's guard expects to find.
    const latest = new Map<string, IsoDate | null>([
      ['maintenance', loaded.flat.maintenance.at(-1)?.validFrom ?? null],
      ...loaded.flat.financing.map((c): [string, IsoDate | null] => [
        `financing:${c.id}`,
        c.periods.at(-1)?.validFrom ?? null,
      ]),
      ...loaded.flat.usage.map((c): [string, IsoDate | null] => [
        `usage:${c.id}`,
        c.periods.at(-1)?.validFrom ?? null,
      ]),
    ])

    const statements: Statement[] = []
    const applied: Statement[] = []
    const add = (change: {
      statements: readonly Statement[]
      appliedBy: Statement
    }) => {
      statements.push(...change.statements)
      applied.push(change.appliedBy)
    }

    for (const change of suggestion.changes) {
      add(build(change))
    }
    for (const { name, target } of suggestion.remembered) {
      if (target.type === 'maintenance') {
        continue
      }
      statements.push(
        deps.readings.rememberName(
          propertyId,
          name,
          target.type === 'financing'
            ? { financingChargeId: idOf(target.id) }
            : { usageChargeId: idOf(target.id) },
        ),
      )
    }

    if (created.financing.length + created.usage.length > 0) {
      // Last: the inserts look at the reading as it was.
      statements.push(
        deps.readings.acceptedCharges(
          documentId,
          stored.stored,
          withCreatedCharges(stored.reading, suggestion, idOf),
          created,
          deps.now(),
        ),
      )
    }

    function build(change: Change) {
      switch (change.type) {
        case 'amount': {
          const { target, from, amount } = change
          const key =
            target.type === 'maintenance'
              ? 'maintenance'
              : `${target.type}:${idOf(target.id)}`
          const latestStart = latest.get(key) ?? null
          latest.set(key, from)
          if (target.type === 'maintenance') {
            return recurring.amountChange({
              propertyId,
              actorId,
              kind: 'maintenance_charge',
              amount,
              from,
              latestStart,
            })
          }
          if (target.type === 'financing') {
            return recurring.amountChange({
              propertyId,
              actorId,
              kind: 'financing_charge',
              chargeId: idOf(target.id),
              amount,
              from,
              latestStart,
            })
          }
          return usage.amountChange({
            propertyId,
            actorId,
            chargeId: idOf(target.id),
            amount,
            from,
            latestStart: latestStart ?? from,
            corrects: latestStart === from,
          })
        }
        case 'new_financing': {
          const chargeId = crypto.randomUUID()
          real.set(change.id, chargeId)
          created.financing.push(chargeId)
          latest.set(`financing:${chargeId}`, change.from)
          return recurring.addFinancingChargeChange(
            {
              propertyId,
              actorId,
              chargeId,
              name: change.name,
              amount: change.amount,
              from: change.from,
            },
            whileUnchanged,
          )
        }
        case 'new_usage': {
          const chargeId = crypto.randomUUID()
          real.set(change.id, chargeId)
          created.usage.push(chargeId)
          latest.set(`usage:${chargeId}`, change.from)
          return usage.addChange(
            {
              propertyId,
              actorId,
              kind: change.kind,
              basis: change.basis,
              description: change.description,
              amount: change.amount,
              from: change.from,
            },
            chargeId,
            whileUnchanged,
          )
        }
        case 'one_off':
          return recurring.exceptionChange({
            propertyId,
            actorId,
            kind: 'maintenance_charge',
            month: change.month.slice(0, 7),
            amount: change.amount,
            note: null,
          })
      }
    }

    if (statements.length === 0) {
      return { ok: true, changes: 0, missed: 0 }
    }
    const [first, ...rest] = statements
    const outcome = await atomicBatch(deps.db, [first, ...rest])
    const storedCount = applied.filter((s) => outcome.applied(s)).length
    if (suggestion.changes.length > 0 && storedCount === 0) {
      return missed(changedMeanwhile)
    }
    if (storedCount > 0) {
      await recordChange(deps, 'charge_invoice.accepted', {
        propertyId,
        subjectId: documentId,
        changes: storedCount,
      })
    }
    return {
      ok: true,
      changes: storedCount,
      missed: suggestion.changes.length - storedCount,
    }
  })
}
