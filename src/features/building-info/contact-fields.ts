// Which details each kind of building contact has (openspec: building-info,
// "Adding a building contact"). The form shows the fields by it and the
// schema drops the rest, so a detail left behind by a changed kind never
// reaches the database.
import {
  BUILDING_CONTACT_KINDS,
  type BuildingContactKind,
} from '#/server/db/schema'

export { BUILDING_CONTACT_KINDS }
export type { BuildingContactKind }

/** The details of a contact, as the columns and the form name them. */
export const CONTACT_DETAILS = [
  'name',
  'phone',
  'onCallPhone',
  'email',
  'websiteUrl',
  'faultReportUrl',
] as const
export type ContactDetail = (typeof CONTACT_DETAILS)[number]

const ALL_BUT_ON_CALL = CONTACT_DETAILS.filter(
  (detail) => detail !== 'onCallPhone',
)

const FIELDS: Record<BuildingContactKind, readonly ContactDetail[]> = {
  maintenance: CONTACT_DETAILS,
  property_manager: ALL_BUT_ON_CALL,
  other: ALL_BUT_ON_CALL.filter((detail) => detail !== 'faultReportUrl'),
}

/** The details a kind has. */
export function fieldsOf(kind: BuildingContactKind): readonly ContactDetail[] {
  return FIELDS[kind]
}

/** Whether a kind has a detail. */
export function hasDetail(
  kind: BuildingContactKind,
  detail: ContactDetail,
): boolean {
  return FIELDS[kind].includes(detail)
}
