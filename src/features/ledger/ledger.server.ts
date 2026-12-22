// The income and costs page's read (openspec: ledger). The rows are the
// whole flat's items of the year summary, so the year's totals are the
// whole flat's form 7H rows. It only reads, so it logs nothing.
import {
  loadWholeFlatYear,
  type YearSummaryDeps,
} from '#/features/year-summary/year-summary.server'
import type { Month } from '#/features/recurring-amounts/periods'
import type { SharingRepository } from '#/features/sharing/sharing.repository.server'
import type { IsoDate } from '#/lib/dates'
import { ledgerOfYear, type Ledger } from './ledger'

export type LedgerDeps = YearSummaryDeps & {
  sharing: Pick<SharingRepository, 'recordingAccess'>
}

export type LedgerView =
  | {
      ok: true
      today: IsoDate
      property: { id: string; streetAddress: string }
      /** The years the flat had an owner, oldest first. */
      years: number[]
      year: number
      /** Row 2.1, rows 2.2–2.5 and their difference, cents. */
      income: number
      costs: number
      net: number
      /** The year's capitalised financing charges, cents; 0 when none. */
      capitalised: number
      /** Damage kept from deposits over the year's annual repairs, cents. */
      damageNotCounted: number
      /** The months with a financing charge and no treatment. */
      treatmentNotSet: Month[]
      ledger: Ledger
      /**
       * The user may set one-off months, as on the one-off routes: a charge
       * or usage charge row then opens its form (openspec: ledger).
       */
      canSetOneOff: boolean
    }
  | { ok: false; reason: 'property_not_found' }

export async function getLedgerView(
  deps: LedgerDeps,
  propertyId: string,
  year?: number,
): Promise<LedgerView> {
  const [loaded, access] = await Promise.all([
    loadWholeFlatYear(deps, propertyId, year),
    deps.sharing.recordingAccess(deps.userId, propertyId),
  ])
  if (loaded === null) {
    return { ok: false, reason: 'property_not_found' }
  }
  const { rows, outside, checks } = loaded.result
  const { '2.1': income, ...costRows } = rows
  const costs = Object.values(costRows).reduce((sum, row) => sum + row.cents, 0)
  const untreated = checks.find((check) => check.kind === 'treatment_not_set')
  return {
    ok: true,
    today: loaded.today,
    property: { id: loaded.flat.id, streetAddress: loaded.flat.streetAddress },
    years: loaded.years,
    year: loaded.year,
    income: income.cents,
    costs,
    net: income.cents - costs,
    capitalised: outside.capitalised,
    damageNotCounted: outside.depositDamage,
    treatmentNotSet: untreated?.months ?? [],
    ledger: ledgerOfYear({
      items: loaded.items,
      outside: loaded.outside,
      entries: loaded.input.entries,
      tenancies: loaded.input.tenancies,
      year: loaded.year,
    }),
    canSetOneOff: access?.canRecord ?? false,
  }
}
