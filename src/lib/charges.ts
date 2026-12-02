// What a monthly charge or fee is for, and how its amount is counted
// (openspec: usage-charges, tenancies). The kinds and bases are shared by the
// flat's usage charges and the tenancy's fees. Here rather than in the schema
// so the forms and labels in lib/ can use them without the server
// (scripts/docs/architecture.ts, the layers); the schema re-exports them.

export const CHARGE_KINDS = ['water', 'parking', 'sauna', 'other'] as const
export const CHARGE_BASES = ['fixed', 'per_occupant'] as const
export type ChargeKind = (typeof CHARGE_KINDS)[number]
export type ChargeBasis = (typeof CHARGE_BASES)[number]
