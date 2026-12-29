// The tenants of tenancies (openspec: tenancies, "The tenants of a tenancy").
// A read of tenancies left joins `tenancy_tenants` and groups the rows with
// `groupTenants`, so it makes no more queries than before. A tenancy without
// rows (stored by the previous version after the migration) reads as one
// tenant from the old columns, divided as the migration divides them.
import { asc, eq, inArray } from 'drizzle-orm'
import { splitName, type Tenant } from '#/lib/tenant-names'
import { inChunks } from '#/server/db/chunks'
import { tenancies, tenancyTenants } from '#/server/db/schema'
import type { Db } from '#/server/platform/db.server'

/** The columns of a joined tenant row: all null when the tenancy has none. */
export const tenantColumns = {
  firstName: tenancyTenants.firstName,
  lastName: tenancyTenants.lastName,
  phone: tenancyTenants.phone,
  email: tenancyTenants.email,
}

/** The old columns of `tenancies`, the first tenant until they are dropped. */
export const legacyTenantColumns = {
  name: tenancies.tenantName,
  phone: tenancies.tenantPhone,
  email: tenancies.tenantEmail,
}

interface TenantRow {
  firstName: string | null
  lastName: string | null
  phone: string | null
  email: string | null
}

/** One row of a read that left joins the tenants. */
export interface JoinedTenantRow<T> {
  tenancy: T & { id: string }
  tenant: TenantRow | null
  legacy: { name: string; phone: string | null; email: string | null }
}

/**
 * Groups rows of a tenancy joined with its tenants, in the order the
 * tenancies first appear and the tenants' own order within each.
 */
export function groupTenants<T extends { id: string }>(
  rows: readonly JoinedTenantRow<T>[],
): (T & { tenants: Tenant[] })[] {
  const byId = new Map<string, T & { tenants: Tenant[] }>()
  for (const { tenancy, tenant, legacy } of rows) {
    let grouped = byId.get(tenancy.id)
    if (grouped === undefined) {
      grouped = { ...tenancy, tenants: [] }
      byId.set(tenancy.id, grouped)
    }
    if (tenant?.firstName != null) {
      grouped.tenants.push({
        firstName: tenant.firstName,
        lastName: tenant.lastName,
        phone: tenant.phone,
        email: tenant.email,
      })
    }
    // Rows of a tenancy are all or none: a tenancy without any has one row
    // with no tenant, and then reads from the old columns.
    if (tenant?.firstName == null && grouped.tenants.length === 0) {
      grouped.tenants.push({
        ...splitName(legacy.name),
        phone: legacy.phone,
        email: legacy.email,
      })
    }
  }
  return [...byId.values()]
}

export function tenantRepository(db: Db) {
  return {
    /**
     * The tenants of tenancies by tenancy id, in order, with the same
     * queries whatever their number. Every existing tenancy given has an
     * entry; an id that isn't a tenancy has none.
     */
    async tenantsFor(
      tenancyIds: readonly string[],
    ): Promise<Record<string, Tenant[]>> {
      const rows = await inChunks(tenancyIds, (chunk) =>
        db
          .select({
            tenancy: { id: tenancies.id },
            tenant: tenantColumns,
            legacy: legacyTenantColumns,
          })
          .from(tenancies)
          .leftJoin(tenancyTenants, eq(tenancyTenants.tenancyId, tenancies.id))
          .where(inArray(tenancies.id, chunk))
          .orderBy(asc(tenancyTenants.position)),
      )
      return Object.fromEntries(
        groupTenants(rows).map(({ id, tenants }) => [id, tenants]),
      )
    },
  }
}
