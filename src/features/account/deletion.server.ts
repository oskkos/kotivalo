// Deleting one's own account (openspec: account-deletion): the logic behind
// the server functions in functions.ts, with its dependencies passed in so
// Workers tests can drive it. The account is anonymised, not removed: other
// people's records keep pointing to it. A flat nobody else has owned goes
// with it, with its files.
import { EMAIL_REASONS } from '#/features/authentication/sign-in.server'
import type { UserRepository } from '#/features/authentication/user.repository.server'
import { sortByStreetAddress } from '#/features/properties/property'
import { endForDeletion } from '#/features/plus-subscription/account.server'
import type { BillingRepository } from '#/features/plus-subscription/billing.repository.server'
import { userFlats } from '#/features/properties/property-data.server'
import type { PropertyRepository } from '#/features/properties/property.repository.server'
import type { AlertReason, FieldReason } from '#/lib/reasons'
import type { Locale } from '#/paraglide/runtime.js'
import type { Auth } from '#/server/auth/auth'
import type { Billing } from '#/server/billing/billing'
import { EmailError, type SendEmail } from '#/server/email/email'
import { deleteStoredFiles } from '#/server/files/delete'
import type { FileStorage } from '#/server/files/storage'
import type { Logger } from '#/server/log/log'
import { atomicallyAll, type Db } from '#/server/platform/db.server'
import type { LimitRule } from '#/server/platform/limits.server'
import { deletionCodeEmail } from './deletion-email'

export interface AccountDeletionDeps {
  userId: string
  /** The account's address and language: the code goes there, in it. */
  email: string
  locale: Locale
  auth: Auth
  sendEmail: SendEmail
  log: Logger
  consumeLimit: (key: string, rule: LimitRule) => Promise<{ allowed: boolean }>
  /** The app's origin, for the logo in the email. */
  appUrl: string
  db: Db
  properties: PropertyRepository
  users: UserRepository
  storage: FileStorage
  /** Undefined when there is no payment provider. */
  billing: Billing | undefined
  subscriptions: BillingRepository
  now: () => Date
}

/** Each code is an email, and the email budget is shared with sign-in. */
export const DELETION_CODE_LIMIT = {
  windowSeconds: 60 * 60,
  max: 3,
} as const satisfies LimitRule

export interface AccountDeletion {
  /** Street addresses of the flats that go with the account. */
  deleted: string[]
  /** Street addresses of the flats that stay with other people. */
  staying: string[]
}

/** What deleting the account would do, for the page that asks. */
export async function accountDeletion(
  deps: AccountDeletionDeps,
): Promise<AccountDeletion> {
  const [soleIds, { accessible: flats }] = await Promise.all([
    deps.properties.soleOwnedIds(deps.userId),
    userFlats(deps, { former: false }),
  ])
  const gone = new Set(soleIds)
  const addresses = (own: boolean) =>
    sortByStreetAddress(
      flats.filter((flat) => gone.has(flat.id) === own),
      deps.locale,
    ).map((flat) => flat.streetAddress)
  return { deleted: addresses(true), staying: addresses(false) }
}

export type RequestDeletionCodeResult =
  { ok: true } | { ok: false; reason: AlertReason }

/** Emails the user a code that confirms the deletion. */
export async function requestDeletionCode(
  deps: AccountDeletionDeps,
): Promise<RequestDeletionCodeResult> {
  const limit = await deps.consumeLimit(
    `deletion-code:${deps.userId}`,
    DELETION_CODE_LIMIT,
  )
  if (!limit.allowed) {
    deps.log.warn('account.deletion_limit_reached')
    return { ok: false, reason: 'limit_reached' }
  }
  const code = await deps.auth.createDeletionCode(deps.email)
  try {
    await deps.sendEmail(
      deletionCodeEmail({
        to: deps.email,
        code,
        locale: deps.locale,
        appUrl: deps.appUrl,
      }),
    )
  } catch (error) {
    if (error instanceof EmailError) {
      deps.log.error(
        'account.deletion_code_email_failed',
        { failure: error.failure },
        error,
      )
      return { ok: false, reason: EMAIL_REASONS[error.failure] }
    }
    throw error
  }
  deps.log.info('account.deletion_code_requested')
  return { ok: true }
}

export type DeleteAccountResult =
  { ok: true } | { ok: false; reason: FieldReason | AlertReason }

/**
 * Deletes the account when the code is right. A paid subscription ends first:
 * when it can't be ended, nothing is deleted. Then, in one batch: the flats
 * nobody else has owned (each guarded, so a flat that got another owner in
 * the meantime stays) and the anonymising of the user. Then the files of
 * the flats that are gone; a failed file delete is logged and doesn't undo
 * the deletion.
 */
export async function deleteAccount(
  deps: AccountDeletionDeps,
  code: string,
): Promise<DeleteAccountResult> {
  const checked = await deps.auth.checkDeletionCode(deps.email, code)
  if (!checked.ok) {
    deps.log.info('account.deletion_refused', { reason: checked.failure })
    return { ok: false, reason: checked.failure }
  }

  if (!(await endForDeletion(deps))) {
    return { ok: false, reason: 'payment_unavailable' }
  }

  const flatIds = await deps.properties.soleOwnedIds(deps.userId)
  const keys: Record<string, string[]> = {}
  for (const id of flatIds) {
    keys[id] = await deps.properties.fileKeys(id)
  }
  // The anonymising statements come last, after the flats'.
  const statements = [
    ...flatIds.map((id) =>
      deps.properties.guardedDeleteStatement(deps.userId, id),
    ),
    ...deps.users.anonymiseStatements(
      deps.userId,
      deps.email,
      deps.now(),
      deps.auth.codeIdentifiers(deps.email),
      deps.auth.newEmailCodePrefix(deps.userId),
    ),
  ]
  await atomicallyAll(deps.db, statements)

  const remaining = new Set(await deps.properties.existing(flatIds))
  const deleted = flatIds.filter((id) => !remaining.has(id))
  await deleteStoredFiles(
    deps.storage,
    deps.log,
    deleted.flatMap((id) => keys[id] ?? []),
    'account.file_delete_failed',
  )
  deps.log.info('account.deleted', { propertyIds: deleted.join(',') })
  return { ok: true }
}
