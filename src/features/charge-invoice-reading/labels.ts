// The flat's charges as names, so a suggestion can say which charge it means.
import type { ChargeBasis, ChargeKind } from '#/lib/charges'
import type { Change } from './suggest'

/** The flat's charges as names, so a change can say which charge it is. */
export interface ChargeLabels {
  financing: { id: string; name: string | null }[]
  usage: {
    id: string
    kind: ChargeKind
    basis: ChargeBasis
    description: string | null
  }[]
}

/**
 * The labels with the charges the suggestion creates (`new:<n>`), so a later
 * period's change to one of them can be named too.
 */
export function withNewCharges(
  labels: ChargeLabels,
  changes: readonly Change[],
): ChargeLabels {
  return {
    financing: [
      ...labels.financing,
      ...changes
        .filter((change) => change.type === 'new_financing')
        .map(({ id, name }) => ({ id, name })),
    ],
    usage: [
      ...labels.usage,
      ...changes
        .filter((change) => change.type === 'new_usage')
        .map(({ id, kind, basis, description }) => ({
          id,
          kind,
          basis,
          description,
        })),
    ],
  }
}
