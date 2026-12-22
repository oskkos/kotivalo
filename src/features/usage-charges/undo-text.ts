// What the undo confirmation says when the usage charge's only amount is
// undone and the usage charge is removed with it (openspec: usage-charges,
// "Undoing the latest usage charge change"): how many one-off months go too.
import { chargeName } from '#/lib/charge-labels'
import { m } from '#/paraglide/messages.js'
import type { UsageChargePeriods } from './months'

export function undoRemovalText(charge: UsageChargePeriods): string {
  const name = chargeName(charge)
  return charge.exceptions.length > 0
    ? m.usage_charge_undo_remove_exceptions({
        name,
        count: charge.exceptions.length,
      })
    : m.usage_charge_undo_remove({ name })
}
