// The order of a flat's building contacts on its card: maintenance companies
// first, then property managers, then others; those of a kind in the order
// they were added (openspec: building-info, "The building info on the flat
// details page").
import {
  BUILDING_CONTACT_KINDS,
  type BuildingContactKind,
} from './contact-fields'

export function sortContacts<
  T extends { kind: BuildingContactKind; createdAt: Date; id: string },
>(contacts: readonly T[]): T[] {
  return [...contacts].sort(
    (a, b) =>
      BUILDING_CONTACT_KINDS.indexOf(a.kind) -
        BUILDING_CONTACT_KINDS.indexOf(b.kind) ||
      a.createdAt.getTime() - b.createdAt.getTime() ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
  )
}
