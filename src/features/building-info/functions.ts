// Server functions for a flat's building info, called by the flat details
// page and the forms. The logic is in building-info.server.ts; these check
// the session and wire in the request context.
import { createServerFn } from '@tanstack/react-start'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { changeNotifier } from '#/features/change-notifications/send.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { getRequestContext } from '#/server/platform/context.server'
import { buildingInfoRepository } from './building-info.repository.server'
import {
  addContact as add,
  getContact as getOne,
  getNewContact as getNew,
  getNotes as getNotesOf,
  removeContact as remove,
  saveNotes as save,
  updateContact as update,
  type BuildingInfoDeps,
} from './building-info.server'
import {
  addContactInput,
  contactRefInput,
  propertyRefInput,
  saveNotesInput,
  updateContactInput,
} from './schemas'

/**
 * The signed-in user's dependencies. Pages are protected by the signed-in
 * layout, endpoints are not: without a session this throws.
 */
async function buildingInfoDeps(): Promise<BuildingInfoDeps> {
  const context = getRequestContext()
  const session = await context.auth.getSession()
  if (!session) {
    throw new Error('Not signed in')
  }
  return {
    userId: session.user.id,
    buildingInfo: buildingInfoRepository(context.db),
    properties: propertyRepository(context.db),
    sharing: sharingRepository(context.db),
    log: context.log,
    changes: changeRepository(context.db),
    notify: changeNotifier(context),
    now: () => new Date(),
  }
}

export const getNewBuildingContact = createServerFn({ method: 'GET' })
  .validator(propertyRefInput)
  .handler(async ({ data }) =>
    getNew(await buildingInfoDeps(), data.propertyId),
  )

export const getBuildingContact = createServerFn({ method: 'GET' })
  .validator(contactRefInput)
  .handler(async ({ data }) =>
    getOne(await buildingInfoDeps(), data.propertyId, data.contactId),
  )

export const getBuildingNotes = createServerFn({ method: 'GET' })
  .validator(propertyRefInput)
  .handler(async ({ data }) =>
    getNotesOf(await buildingInfoDeps(), data.propertyId),
  )

export const addBuildingContact = createServerFn({ method: 'POST' })
  .validator(addContactInput)
  .handler(async ({ data }) => {
    const { propertyId, ...details } = data
    return add(await buildingInfoDeps(), propertyId, details)
  })

export const updateBuildingContact = createServerFn({ method: 'POST' })
  .validator(updateContactInput)
  .handler(async ({ data }) => {
    const { propertyId, contactId, ...details } = data
    return update(await buildingInfoDeps(), propertyId, contactId, details)
  })

export const removeBuildingContact = createServerFn({ method: 'POST' })
  .validator(contactRefInput)
  .handler(async ({ data }) =>
    remove(await buildingInfoDeps(), data.propertyId, data.contactId),
  )

export const saveBuildingNotes = createServerFn({ method: 'POST' })
  .validator(saveNotesInput)
  .handler(async ({ data }) => {
    const { propertyId, ...notes } = data
    return save(await buildingInfoDeps(), propertyId, notes)
  })
