// A tenant for a test, from a full name as it was typed before tenants had
// first and last names.
import type { Tenant } from '#/lib/tenant-names'

/**
 * A name stored in one piece, divided at its first space: the part before it
 * is the first name and the rest the last name. Migration 0040 divides the
 * same way.
 */
export function splitName(name: string): {
  firstName: string
  lastName: string | null
} {
  const trimmed = name.trim()
  const space = trimmed.indexOf(' ')
  if (space === -1) {
    return { firstName: trimmed, lastName: null }
  }
  const lastName = trimmed.slice(space + 1).trim()
  return {
    firstName: trimmed.slice(0, space),
    lastName: lastName === '' ? null : lastName,
  }
}

export function tenantNamed(name: string): Tenant {
  return { ...splitName(name), phone: null, email: null }
}
