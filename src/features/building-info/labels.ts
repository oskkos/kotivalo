// The words of a building contact's kind and of the notes' headings
// (openspec: building-info). Static message calls, as ESLint forbids dynamic
// message keys.
import { m } from '#/paraglide/messages.js'
import type { BuildingContactKind } from './contact-fields'

export const kindLabel: Record<BuildingContactKind, () => string> = {
  maintenance: () => m.building_kind_maintenance(),
  property_manager: () => m.building_kind_property_manager(),
  other: () => m.building_kind_other(),
}

/** The notes' headings in the order of the form and the card. */
export const NOTE_KEYS = [
  'sauna',
  'laundry',
  'waste',
  'parking',
  'other',
] as const
export type NoteKey = (typeof NOTE_KEYS)[number]

export const noteLabel: Record<NoteKey, () => string> = {
  sauna: () => m.building_note_sauna(),
  laundry: () => m.building_note_laundry(),
  waste: () => m.building_note_waste(),
  parking: () => m.building_note_parking(),
  other: () => m.building_note_other(),
}
