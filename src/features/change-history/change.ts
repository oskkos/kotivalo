// A recorded change as the repository reads it (openspec: change-history),
// a type of its own so the pure view can use it without the repository.
import type { ChargeKind } from '#/lib/charges'
import type { Tenant } from '#/lib/tenant-names'
import type {
  DocumentKind,
  TransactionCategory,
  TransactionType,
} from '#/server/db/schema'

/**
 * A recorded change with its subject's current details, each of which is
 * `null` when the change's subject isn't of that kind or has been deleted.
 */
export interface ChangeRow {
  id: string
  kind: string
  subjectId: string | null
  createdAt: Date
  actorId: string
  /** `null` for a deleted account. */
  actorName: string | null
  entry: {
    type: TransactionType
    category: TransactionCategory
    amount: number
  } | null
  payment: { tenancyId: string; month: string; amount: number } | null
  document: { name: string; kind: DocumentKind } | null
  /** `depositReturned`: the tenancy's deposit return exists now. */
  tenancy: { tenants: Tenant[]; depositReturned: boolean } | null
  usageCharge: { kind: ChargeKind; description: string | null } | null
}
