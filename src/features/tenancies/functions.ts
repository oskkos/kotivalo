// Server functions for tenancies, called by the Tenancy page and its forms.
// The logic is in tenancies.server.ts; these validate the input with the
// shared schemas, check the session and wire in the request context.
import { changeRepository } from '#/features/change-history/change.repository.server'
import { changeNotifier } from '#/features/change-notifications/send.server'
import { createServerFn } from '@tanstack/react-start'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { recurringAmountRepository } from '#/features/recurring-amounts/recurring-amount.repository.server'
import { propertyRepository } from '#/features/properties/property.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { getRequestContext } from '#/server/platform/context.server'
import {
  addTenantFeeInput,
  createTenancyInput,
  endTenancyInput,
  markContractMadeInput,
  propertyRefInput,
  removeRentExceptionInput,
  setRentExceptionInput,
  setTenancyOccupantsInput,
  setTenancyRentInput,
  setTenantFeeInput,
  tenancyRefInput,
  tenantFeeRefInput,
  updateTenancyInput,
} from './schemas'
import {
  addTenantFee as addFee,
  cancelTenancyEnding as cancel,
  correctTenancyEnding as correctEnding,
  createTenancy as create,
  endTenancy as end,
  getNewTenancyOptions as newOptions,
  getTenancies as getList,
  getTenancy as getOne,
  getTenancyPage as getPage,
  listTenancyStatuses as listStatuses,
  markContractMade as markMade,
  removeTenancy as remove,
  removeTenancyRentException as removeRentException,
  setTenancyRentException as setRentException,
  setTenancyOccupants as setOccupants,
  setTenancyRent as setRent,
  setTenantFee as setFee,
  undoTenantFee as undoFee,
  undoTenancyOccupants as undoOccupants,
  undoTenancyRent as undoRent,
  updateTenancy as update,
  type TenancyDeps,
} from './tenancies.server'
import { documentRepository } from '#/features/documents/document.repository.server'
import { depositReturnRepository } from '#/features/deposits/deposit-return.repository.server'
import { rentIncreaseTermsRepository } from '#/features/rent-increases/terms.repository.server'
import { figuresDeps } from '#/features/rent-increases/figures-deps.server'
import { figuresFor } from '#/features/rent-increases/index-figures.server'
import { tenancyRepository } from './tenancy.repository.server'

/**
 * The signed-in user's dependencies. Pages are protected by the signed-in
 * layout, endpoints are not: without a session this throws.
 */
async function tenancyDeps(): Promise<TenancyDeps> {
  const context = getRequestContext()
  const session = await context.auth.getSession()
  if (!session) {
    throw new Error('Not signed in')
  }
  return {
    userId: session.user.id,
    tenancies: tenancyRepository(context.db),
    depositReturns: depositReturnRepository(context.db),
    documents: documentRepository(context.db),
    properties: propertyRepository(context.db),
    ownership: ownershipRepository(context.db),
    amounts: recurringAmountRepository(context.db),
    sharing: sharingRepository(context.db),
    log: context.log,
    changes: changeRepository(context.db),
    notify: changeNotifier(context),
    increaseTerms: rentIncreaseTermsRepository(context.db),
    indexFigures: () => figuresFor(figuresDeps(context)),
    now: () => new Date(),
  }
}

export const getTenancies = createServerFn({ method: 'GET' })
  .validator(propertyRefInput)
  .handler(async ({ data }) => getList(await tenancyDeps(), data.propertyId))

export const getNewTenancyOptions = createServerFn({ method: 'GET' })
  .validator(propertyRefInput)
  .handler(async ({ data }) => newOptions(await tenancyDeps(), data.propertyId))

export const getTenancy = createServerFn({ method: 'GET' })
  .validator(tenancyRefInput)
  .handler(async ({ data }) =>
    getOne(await tenancyDeps(), data.propertyId, data.tenancyId),
  )

export const getTenancyPage = createServerFn({ method: 'GET' })
  .validator(tenancyRefInput)
  .handler(async ({ data }) =>
    getPage(await tenancyDeps(), data.propertyId, data.tenancyId),
  )

export const createTenancy = createServerFn({ method: 'POST' })
  .validator(createTenancyInput)
  .handler(async ({ data }) => {
    const { propertyId, rent, occupants, ending, copyFeeIds, ...fields } = data
    return create(
      await tenancyDeps(),
      propertyId,
      fields,
      rent,
      occupants,
      ending,
      copyFeeIds,
    )
  })

export const updateTenancy = createServerFn({ method: 'POST' })
  .validator(updateTenancyInput)
  .handler(async ({ data }) => {
    const { propertyId, tenancyId, version, ...fields } = data
    return update(await tenancyDeps(), propertyId, tenancyId, fields, version)
  })

export const endTenancy = createServerFn({ method: 'POST' })
  .validator(endTenancyInput)
  .handler(async ({ data }) => {
    const { propertyId, tenancyId, ...ending } = data
    return end(await tenancyDeps(), propertyId, tenancyId, ending)
  })

/** The same fields as ending a tenancy (openspec: "Correcting an ending"). */
export const correctTenancyEnding = createServerFn({ method: 'POST' })
  .validator(endTenancyInput)
  .handler(async ({ data }) => {
    const { propertyId, tenancyId, ...ending } = data
    return correctEnding(await tenancyDeps(), propertyId, tenancyId, ending)
  })

export const markContractMade = createServerFn({ method: 'POST' })
  .validator(markContractMadeInput)
  .handler(async ({ data }) =>
    markMade(
      await tenancyDeps(),
      data.propertyId,
      data.tenancyId,
      data.contractMade,
    ),
  )

export const cancelTenancyEnding = createServerFn({ method: 'POST' })
  .validator(tenancyRefInput)
  .handler(async ({ data }) =>
    cancel(await tenancyDeps(), data.propertyId, data.tenancyId),
  )

export const removeTenancy = createServerFn({ method: 'POST' })
  .validator(tenancyRefInput)
  .handler(async ({ data }) =>
    remove(await tenancyDeps(), data.propertyId, data.tenancyId),
  )

export const listTenancyStatuses = createServerFn({ method: 'GET' }).handler(
  async () => listStatuses(await tenancyDeps()),
)

export const setTenancyRent = createServerFn({ method: 'POST' })
  .validator(setTenancyRentInput)
  .handler(async ({ data }) => {
    const { propertyId, tenancyId, amount, from, indexMonth } = data
    return setRent(await tenancyDeps(), propertyId, tenancyId, {
      amount,
      from,
      indexMonth,
    })
  })

export const undoTenancyRent = createServerFn({ method: 'POST' })
  .validator(tenancyRefInput)
  .handler(async ({ data }) =>
    undoRent(await tenancyDeps(), data.propertyId, data.tenancyId),
  )

export const setTenancyOccupants = createServerFn({ method: 'POST' })
  .validator(setTenancyOccupantsInput)
  .handler(async ({ data }) => {
    const { propertyId, tenancyId, persons, from } = data
    return setOccupants(await tenancyDeps(), propertyId, tenancyId, {
      persons,
      from,
    })
  })

export const undoTenancyOccupants = createServerFn({ method: 'POST' })
  .validator(tenancyRefInput)
  .handler(async ({ data }) =>
    undoOccupants(await tenancyDeps(), data.propertyId, data.tenancyId),
  )

export const addTenantFee = createServerFn({ method: 'POST' })
  .validator(addTenantFeeInput)
  .handler(async ({ data }) => {
    const { propertyId, tenancyId, kind, basis, description, amount, from } =
      data
    return addFee(await tenancyDeps(), propertyId, tenancyId, {
      kind,
      basis,
      description,
      amount,
      from,
    })
  })

export const setTenantFee = createServerFn({ method: 'POST' })
  .validator(setTenantFeeInput)
  .handler(async ({ data }) => {
    const { propertyId, tenancyId, feeId, amount, from } = data
    return setFee(await tenancyDeps(), propertyId, tenancyId, feeId, {
      amount,
      from,
    })
  })

export const undoTenantFee = createServerFn({ method: 'POST' })
  .validator(tenantFeeRefInput)
  .handler(async ({ data }) =>
    undoFee(await tenancyDeps(), data.propertyId, data.tenancyId, data.feeId),
  )

export const setTenancyRentException = createServerFn({ method: 'POST' })
  .validator(setRentExceptionInput)
  .handler(async ({ data }) => {
    const { propertyId, tenancyId, month, amount, note } = data
    return setRentException(await tenancyDeps(), propertyId, tenancyId, {
      month,
      amount,
      note,
    })
  })

export const removeTenancyRentException = createServerFn({ method: 'POST' })
  .validator(removeRentExceptionInput)
  .handler(async ({ data }) =>
    removeRentException(
      await tenancyDeps(),
      data.propertyId,
      data.tenancyId,
      data.exceptionId,
    ),
  )
