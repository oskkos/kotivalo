// The lease attached on the new tenant form (openspec: documents, "Attaching
// the lease on the new tenant form").
import { MAX_DOCUMENT_NAME_LENGTH } from '#/features/documents/schemas'
import { m } from '#/paraglide/messages.js'

/**
 * The name of a lease stored with a new tenancy: "Vuokrasopimus" and the
 * tenant's name, cut to the length a document's name may have. Not the file's
 * name, which is often a scanner's.
 */
export function leaseName(tenantName: string): string {
  return m
    .tenancy_lease_name({ tenant: tenantName.trim() })
    .slice(0, MAX_DOCUMENT_NAME_LENGTH)
}
