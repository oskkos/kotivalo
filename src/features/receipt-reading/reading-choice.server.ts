// Turning receipt reading off and on (openspec: receipt-reading, "Choosing
// whether receipts are read").
import type { Logger } from '#/server/log/log'
import type { ReadingChoiceRepository } from './reading-choice.repository.server'

export interface ReadingChoiceDeps {
  /** The signed-in user. */
  userId: string
  choice: ReadingChoiceRepository
  log: Logger
  now: () => Date
}

/** Stores the choice; setting what it already is changes and logs nothing. */
export async function setReceiptReading(
  deps: ReadingChoiceDeps,
  on: boolean,
): Promise<{ ok: true }> {
  if ((await deps.choice.isOn(deps.userId)) !== on) {
    await deps.choice.set(deps.userId, on, deps.now())
    deps.log.info('receipt_reading.setting_changed', { enabled: on })
  }
  return { ok: true }
}
