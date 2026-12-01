// Accepting the current terms of use on the acceptance page (openspec:
// privacy). A new user accepts on the welcome page with the name instead
// (features/authentication/display-name.server.ts).
import type { UserRepository } from '#/features/authentication/user.repository.server'
import type { Logger } from '#/server/log/log'
import { TERMS_VERSION } from './version'

export interface AcceptanceDeps {
  /** The signed-in user. */
  userId: string
  users: UserRepository
  log: Logger
  now: () => Date
}

export async function acceptCurrentTerms(
  deps: AcceptanceDeps,
): Promise<{ ok: true }> {
  await deps.users.acceptTerms(deps.userId, TERMS_VERSION, deps.now())
  deps.log.info('privacy.terms_accepted', { version: TERMS_VERSION })
  return { ok: true }
}
