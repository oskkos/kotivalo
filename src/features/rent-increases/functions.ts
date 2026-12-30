// Server functions for a tenancy's rent increase terms, called by the
// Tenancy page, the terms form and the rent form. The logic is in
// rent-increases.server.ts; these validate the input with the shared schemas,
// check the session and wire in the request context.
import { createServerFn } from '@tanstack/react-start'
import { changeRepository } from '#/features/change-history/change.repository.server'
import { changeNotifier } from '#/features/change-notifications/send.server'
import { sharingRepository } from '#/features/sharing/sharing.repository.server'
import { tenancyRepository } from '#/features/tenancies/tenancy.repository.server'
import { isoDateInFinland } from '#/lib/dates'
import { getRequestContext } from '#/server/platform/context.server'
import { figuresDeps } from './figures-deps.server'
import { figuresFor } from './index-figures.server'
import {
  getRentIncreaseInput,
  removeRentIncreaseTermsInput,
  rentIncreaseTermsInput,
  type TermsInput,
} from './schemas'
import {
  getRentIncrease as getOne,
  removeRentIncreaseTerms as remove,
  setRentIncreaseTerms as set,
  type RentIncreaseDeps,
} from './rent-increases.server'
import { rentIncreaseTermsRepository } from './terms.repository.server'

/**
 * The signed-in user's dependencies. Pages are protected by the signed-in
 * layout, endpoints are not: without a session this throws.
 */
async function rentIncreaseDeps(): Promise<RentIncreaseDeps> {
  const context = getRequestContext()
  const session = await context.auth.getSession()
  if (!session) {
    throw new Error('Not signed in')
  }
  return {
    userId: session.user.id,
    sharing: sharingRepository(context.db),
    tenancies: tenancyRepository(context.db),
    terms: rentIncreaseTermsRepository(context.db),
    indexFigures: () => figuresFor(figuresDeps(context)),
    log: context.log,
    changes: changeRepository(context.db),
    notify: changeNotifier(context),
    now: () => new Date(),
  }
}

/** The tenancy's terms and, when asked, the index figures a form needs. */
export const getRentIncrease = createServerFn({ method: 'GET' })
  .validator(getRentIncreaseInput)
  .handler(async ({ data }) =>
    getOne(
      await rentIncreaseDeps(),
      data.propertyId,
      data.tenancyId,
      data.figures,
    ),
  )

export const setRentIncreaseTerms = createServerFn({ method: 'POST' })
  .validator((input: TermsInput) =>
    rentIncreaseTermsInput(isoDateInFinland(new Date())).parse(input),
  )
  .handler(async ({ data }) =>
    set(await rentIncreaseDeps(), data.propertyId, data.tenancyId, data.write),
  )

export const removeRentIncreaseTerms = createServerFn({ method: 'POST' })
  .validator(removeRentIncreaseTermsInput)
  .handler(async ({ data }) =>
    remove(await rentIncreaseDeps(), data.propertyId, data.tenancyId),
  )
