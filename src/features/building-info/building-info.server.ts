// A flat's building info: the logic behind the server functions in
// functions.ts, with its dependencies passed in so Workers tests can drive it
// (openspec: building-info). Everyone with access to the flat may read and
// change it, also on a read-only or archived flat: the check is the user's
// role on the flat, not `recordingCheck()`, because this isn't recording.
import type { ChangeRepository } from '#/features/change-history/change.repository.server'
import {
  recordChange,
  type ChangeNotifier,
} from '#/features/change-history/record.server'
import type { Property } from '#/features/properties/property'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import type { SharingRepository } from '#/features/sharing/sharing.repository.server'
import type { AlertReason } from '#/lib/reasons'
import type { Logger } from '#/server/log/log'
import {
  type BuildingContact,
  type BuildingContactDetails,
  type BuildingInfoRepository,
  type BuildingNotes,
} from './building-info.repository.server'
import { MAX_BUILDING_CONTACTS } from './schemas'

export interface BuildingInfoDeps {
  /** The signed-in user. */
  userId: string
  buildingInfo: BuildingInfoRepository
  properties: Pick<PropertyRepository, 'findForUser'>
  sharing: Pick<SharingRepository, 'roleOf'>
  log: Logger
  changes: ChangeRepository
  /** Tells the others of a recorded change (openspec: change-notifications). */
  notify: ChangeNotifier
  now: () => Date
}

interface Refusal {
  ok: false
  reason: Extract<AlertReason, `property_${string}` | `building_${string}`>
}

const noFlat: Refusal = { ok: false, reason: 'property_not_found' }
const noContact: Refusal = { ok: false, reason: 'building_contact_not_found' }

/** The user has access to the flat. */
async function hasAccess(deps: BuildingInfoDeps, propertyId: string) {
  return (await deps.sharing.roleOf(deps.userId, propertyId)) !== undefined
}

/** The flat the forms are for, with their texts. */
export async function getNewContact(
  deps: BuildingInfoDeps,
  propertyId: string,
): Promise<{ ok: true; property: Property } | Refusal> {
  const property = await deps.properties.findForUser(deps.userId, propertyId)
  return property ? { ok: true, property } : noFlat
}

export async function getContact(
  deps: BuildingInfoDeps,
  propertyId: string,
  contactId: string,
): Promise<
  { ok: true; property: Property; contact: BuildingContact } | Refusal
> {
  const [property, contact] = await Promise.all([
    deps.properties.findForUser(deps.userId, propertyId),
    deps.buildingInfo.contact(propertyId, contactId),
  ])
  if (!property) {
    return noFlat
  }
  return contact ? { ok: true, property, contact } : noContact
}

export async function getNotes(
  deps: BuildingInfoDeps,
  propertyId: string,
): Promise<
  { ok: true; property: Property; notes: BuildingNotes | null } | Refusal
> {
  const [property, notes] = await Promise.all([
    deps.properties.findForUser(deps.userId, propertyId),
    deps.buildingInfo.notes(propertyId),
  ])
  return property ? { ok: true, property, notes: notes ?? null } : noFlat
}

export async function addContact(
  deps: BuildingInfoDeps,
  propertyId: string,
  details: BuildingContactDetails,
): Promise<{ ok: true; id: string } | Refusal> {
  if (!(await hasAccess(deps, propertyId))) {
    return noFlat
  }
  const id = await deps.buildingInfo.add(
    propertyId,
    details,
    MAX_BUILDING_CONTACTS,
    deps.now(),
  )
  if (id === null) {
    deps.log.warn('building_info.contact_limit_reached', {
      propertyId,
      limit: MAX_BUILDING_CONTACTS,
    })
    return { ok: false, reason: 'building_contact_limit' }
  }
  await recordChange(deps, 'building_info.contact_added', {
    propertyId,
    contactId: id,
  })
  return { ok: true, id }
}

export async function updateContact(
  deps: BuildingInfoDeps,
  propertyId: string,
  contactId: string,
  details: BuildingContactDetails,
): Promise<{ ok: true } | Refusal> {
  if (!(await hasAccess(deps, propertyId))) {
    return noFlat
  }
  if (
    !(await deps.buildingInfo.update(
      propertyId,
      contactId,
      details,
      deps.now(),
    ))
  ) {
    return noContact
  }
  await recordChange(deps, 'building_info.contact_changed', {
    propertyId,
    contactId,
  })
  return { ok: true }
}

export async function removeContact(
  deps: BuildingInfoDeps,
  propertyId: string,
  contactId: string,
): Promise<{ ok: true } | Refusal> {
  if (!(await hasAccess(deps, propertyId))) {
    return noFlat
  }
  if (!(await deps.buildingInfo.remove(propertyId, contactId))) {
    return noContact
  }
  await recordChange(deps, 'building_info.contact_removed', {
    propertyId,
    contactId,
  })
  return { ok: true }
}

export async function saveNotes(
  deps: BuildingInfoDeps,
  propertyId: string,
  notes: BuildingNotes,
): Promise<{ ok: true } | Refusal> {
  if (!(await hasAccess(deps, propertyId))) {
    return noFlat
  }
  await deps.buildingInfo.saveNotes(propertyId, notes, deps.now())
  await recordChange(deps, 'building_info.notes_changed', { propertyId })
  return { ok: true }
}
