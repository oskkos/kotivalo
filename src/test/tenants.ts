// A tenant for a test, from a full name as it was typed before tenants had
// first and last names.
import { splitName, type Tenant } from '#/lib/tenant-names'

export function tenantNamed(name: string): Tenant {
  return { ...splitName(name), phone: null, email: null }
}
