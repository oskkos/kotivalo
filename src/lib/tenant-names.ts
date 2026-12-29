// How a tenancy's tenants are named (openspec: tenancies, "How a tenancy's
// tenants are named"). Pure, so emails and PDFs pass their own language.
import type { Locale } from '#/paraglide/runtime.js'
import { formatList } from './format'

/** The most tenants a tenancy has. */
export const MAX_TENANTS = 6

/** One tenant of a tenancy; the last name, phone and email may be missing. */
export interface Tenant {
  firstName: string
  lastName: string | null
  phone: string | null
  email: string | null
}

/** What names a tenant: a view that needs no contact details takes only this. */
export type TenantName = Pick<Tenant, 'firstName' | 'lastName'>

/** The first name and the last name, or the first name alone. */
export function fullName(
  tenant: Pick<Tenant, 'firstName' | 'lastName'>,
): string {
  return tenant.lastName === null || tenant.lastName === ''
    ? tenant.firstName
    : `${tenant.firstName} ${tenant.lastName}`
}

/** The full names of the tenants as a list in the language. */
export function tenantNames(
  tenants: readonly Pick<Tenant, 'firstName' | 'lastName'>[],
  locale?: Locale,
): string {
  return formatList(tenants.map(fullName), locale)
}

/**
 * The first names of the tenants as a list in the language, or the full
 * names when two first names are the same (compared without case).
 */
export function tenantFirstNames(
  tenants: readonly Pick<Tenant, 'firstName' | 'lastName'>[],
  locale?: Locale,
): string {
  const firsts = tenants.map((tenant) => tenant.firstName.toLowerCase())
  if (new Set(firsts).size < firsts.length) {
    return tenantNames(tenants, locale)
  }
  return formatList(
    tenants.map((tenant) => tenant.firstName),
    locale,
  )
}

/**
 * A name stored in one piece, divided at its first space: the part before it
 * is the first name and the rest the last name. The migration of
 * `tenancy_tenants` divides the same way.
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

/**
 * Names by tenancy id for a view that lists several tenancies of a flat:
 * the first names, or the full names for the tenancies whose first names
 * would read the same as another's (compared without case).
 */
export function tenantLabels(
  tenancies: readonly {
    id: string
    tenants: readonly Pick<Tenant, 'firstName' | 'lastName'>[]
  }[],
  locale?: Locale,
): Record<string, string> {
  const short = tenancies.map((tenancy) => ({
    id: tenancy.id,
    tenants: tenancy.tenants,
    text: tenantFirstNames(tenancy.tenants, locale),
  }))
  const counts = new Map<string, number>()
  for (const { text } of short) {
    const key = text.toLowerCase()
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return Object.fromEntries(
    short.map(({ id, tenants, text }) => [
      id,
      (counts.get(text.toLowerCase()) ?? 0) > 1
        ? tenantNames(tenants, locale)
        : text,
    ]),
  )
}
