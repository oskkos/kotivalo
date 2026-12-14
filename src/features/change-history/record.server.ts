// The one way a flat's change is logged (openspec: change-history): it logs
// the change's event at `info`, as every change does, and records it in the
// change history. A call site that did only one of them would leave the
// history or the log with a gap; `recorded.test.ts` fails on a change that
// is logged any other way.
import { errorFields, type LogFields, type Logger } from '#/server/log/log'
import type { ChangeRepository } from './change.repository.server'
import type { ChangeKind } from './kinds'

/** A change that was recorded in the flat's change history. */
export interface RecordedChange {
  propertyId: string
  actorId: string
  kind: ChangeKind
  at: Date
}

/**
 * Tells the others with access to the flat of a recorded change (openspec:
 * change-notifications). It starts the work and hands it to `afterResponse`,
 * which lets it finish after the response, so it returns at once and never
 * throws. `changeNotifier(context)` from
 * `features/change-notifications/send.server.ts` builds the real one.
 */
export type ChangeNotifier = (change: RecordedChange) => void

/** What the helper needs from a feature's deps. */
export interface ChangeRecorderDeps {
  /** The signed-in user who made the change. */
  userId: string
  log: Logger
  changes: ChangeRepository
  /** Required, so a feature that records changes also notifies. */
  notify: ChangeNotifier
  now: () => Date
}

/**
 * Logs the change and records it, once it has succeeded. `subjectId` is the
 * record the change's page shows (`kinds.ts`); it is left out of the log
 * line, which carries the call site's other fields as before. Recording is a
 * separate write after the change, not part of its batch, and its failure
 * is logged as a warning and never fails the save: a missing row is
 * harmless next to a lost change. Only a change that was recorded, on a flat
 * Plus covers, is told to the others.
 */
export async function recordChange(
  deps: ChangeRecorderDeps,
  kind: ChangeKind,
  fields: { propertyId: string; subjectId?: string } & LogFields,
): Promise<void> {
  const { subjectId, ...logFields } = fields
  deps.log.info(kind, logFields)
  const at = deps.now()
  let recorded = false
  try {
    recorded = await deps.changes.record({
      propertyId: fields.propertyId,
      actorId: deps.userId,
      kind,
      subjectId: subjectId ?? null,
      at,
    })
  } catch (error) {
    deps.log.warn('change_history.record_failed', {
      propertyId: fields.propertyId,
      kind,
      ...errorFields(error),
    })
  }
  if (recorded) {
    deps.notify({
      propertyId: fields.propertyId,
      actorId: deps.userId,
      kind,
      at,
    })
  }
}
