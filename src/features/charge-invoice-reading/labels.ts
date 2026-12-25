// The flat's charges as names, so a suggestion can say which charge it means.
import type { ChargeBasis, ChargeKind } from '#/lib/charges'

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
