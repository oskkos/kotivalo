// Server functions for rent, charges, financing charges and the treatment,
// called by the Rent and charges page and its forms. The logic is in
// recurring-amounts.server.ts; these validate the input with the shared
// schemas, check the session and wire in the request context.
import { changeRepository } from '#/features/change-history/change.repository.server'
import { changeNotifier } from '#/features/change-notifications/send.server'
import { createServerFn } from '@tanstack/react-start'
import { ownershipRepository } from '#/features/ownership/ownership.repository.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { getRequestContext } from '#/server/platform/context.server'
import { recurringAmountRepository } from './recurring-amount.repository.server'
import {
  addFinancingCharge as addCharge,
  getChargesByMonth as getByMonth,
  getRecurringAmounts as get,
  removeChargeException as removeException,
  renameFinancingCharge as renameCharge,
  setChargeException as setException,
  setFinancingTreatment as setTreatment,
  setRecurringAmount as setAmount,
  undoFinancingTreatment as undoTreatment,
  undoRecurringAmount as undo,
  type RecurringAmountDeps,
} from './recurring-amounts.server'
import {
  addFinancingChargeInput,
  propertyRefInput,
  removeChargeExceptionInput,
  renameFinancingChargeInput,
  setAmountInput,
  setChargeExceptionInput,
  setTreatmentInput,
  undoAmountInput,
} from './schemas'

/**
 * The signed-in user's dependencies. Pages are protected by the signed-in
 * layout, endpoints are not: without a session this throws.
 */
async function recurringAmountDeps(): Promise<RecurringAmountDeps> {
  const context = getRequestContext()
  const session = await context.auth.getSession()
  if (!session) {
    throw new Error('Not signed in')
  }
  return {
    userId: session.user.id,
    amounts: recurringAmountRepository(context.db),
    ownership: ownershipRepository(context.db),
    sharing: sharingRepository(context.db),
    log: context.log,
    changes: changeRepository(context.db),
    notify: changeNotifier(context),
    now: () => new Date(),
  }
}

export const getRecurringAmounts = createServerFn({ method: 'GET' })
  .validator(propertyRefInput)
  .handler(async ({ data }) =>
    get(await recurringAmountDeps(), data.propertyId),
  )

/** The charges page's read: the amounts and the flat's tenancy dates. */
export const getChargesByMonth = createServerFn({ method: 'GET' })
  .validator(propertyRefInput)
  .handler(async ({ data }) =>
    getByMonth(
      {
        ...(await recurringAmountDeps()),
        tenancies: tenancyRepository(getRequestContext().db),
      },
      data.propertyId,
    ),
  )

export const setRecurringAmount = createServerFn({ method: 'POST' })
  .validator(setAmountInput)
  .handler(async ({ data }) =>
    setAmount(await recurringAmountDeps(), data.propertyId, {
      kind: data.kind,
      chargeId: data.chargeId,
      amount: data.amount,
      from: data.from,
    }),
  )

export const undoRecurringAmount = createServerFn({ method: 'POST' })
  .validator(undoAmountInput)
  .handler(async ({ data }) =>
    undo(
      await recurringAmountDeps(),
      data.propertyId,
      data.kind,
      data.chargeId,
    ),
  )

export const addFinancingCharge = createServerFn({ method: 'POST' })
  .validator(addFinancingChargeInput)
  .handler(async ({ data }) =>
    addCharge(await recurringAmountDeps(), data.propertyId, {
      name: data.name,
      amount: data.amount,
      from: data.from,
    }),
  )

export const renameFinancingCharge = createServerFn({ method: 'POST' })
  .validator(renameFinancingChargeInput)
  .handler(async ({ data }) =>
    renameCharge(await recurringAmountDeps(), data.propertyId, {
      chargeId: data.chargeId,
      name: data.name,
    }),
  )

export const setFinancingTreatment = createServerFn({ method: 'POST' })
  .validator(setTreatmentInput)
  .handler(async ({ data }) =>
    setTreatment(await recurringAmountDeps(), data.propertyId, {
      treatment: data.treatment,
      from: data.from,
    }),
  )

export const undoFinancingTreatment = createServerFn({ method: 'POST' })
  .validator(propertyRefInput)
  .handler(async ({ data }) =>
    undoTreatment(await recurringAmountDeps(), data.propertyId),
  )

export const setChargeException = createServerFn({ method: 'POST' })
  .validator(setChargeExceptionInput)
  .handler(async ({ data }) =>
    setException(await recurringAmountDeps(), data.propertyId, {
      charge: data.charge,
      month: data.month,
      amount: data.amount,
      note: data.note,
    }),
  )

export const removeChargeException = createServerFn({ method: 'POST' })
  .validator(removeChargeExceptionInput)
  .handler(async ({ data }) =>
    removeException(
      await recurringAmountDeps(),
      data.propertyId,
      data.exceptionId,
    ),
  )
