// Signing in, independent of the auth library (CLAUDE.md, "Cloudflare stays
// inside src/server/platform/"). Server code gets an `Auth` from the request
// context; Better Auth behind it lives in src/server/platform/auth.server.ts.
import type { ColorScheme } from '#/lib/color-scheme'
import type { Locale } from '#/paraglide/runtime.js'

/** Sign-in code rules (spec: "Rejecting wrong and expired codes"). */
export const SIGN_IN_CODE = {
  length: 6,
  validSeconds: 10 * 60,
  attempts: 5,
} as const

export interface AuthUser {
  id: string
  email: string
  /** The display name; empty until the user has given one. */
  name: string
  /** The language stored on the account. */
  locale: Locale
  /** The appearance stored on the account. */
  colorScheme: ColorScheme
  /** The version of the terms of use the user accepted; null if none. */
  termsVersion: number | null
  /** The newest entry of what is new the user has seen; null if none. */
  whatsNewSeen: string | null
}

export interface AuthSession {
  /** The session's row id (not its token). */
  id: string
  user: AuthUser
  expiresAt: Date
}

/**
 * Why a code did not sign the user in:
 * - `code_wrong`: not the code that was sent (or no code was sent)
 * - `code_expired`: older than its validity
 * - `code_attempts_used`: too many wrong attempts; a new code is needed
 */
export type SignInFailure = 'code_wrong' | 'code_expired' | 'code_attempts_used'

export type SignInResult =
  { ok: true; user: AuthUser } | { ok: false; failure: SignInFailure }

export type CodeCheck = { ok: true } | { ok: false; failure: SignInFailure }

/** Why the address did not change: a code's failure, or an address that has an account. */
export type ChangeEmailResult =
  { ok: true } | { ok: false; failure: SignInFailure | 'email_in_use' }

export interface Auth {
  /**
   * Creates a 6-digit sign-in code for the address and returns it, so the
   * caller can email it. A new code replaces any earlier one.
   */
  createSignInCode(email: string): Promise<string>
  /**
   * Creates a 6-digit code that confirms deleting the account with this
   * address and returns it, so the caller can email it. It is a code of its
   * own: a sign-in code can't delete an account and this one can't sign in.
   * A new code replaces any earlier one.
   */
  createDeletionCode(email: string): Promise<string>
  /** Checks a deletion code; the same failures as a sign-in code. */
  checkDeletionCode(email: string, code: string): Promise<CodeCheck>
  /**
   * Creates the code that confirms an email change from the account's current
   * address (a code of its own: it signs nobody in and deletes nothing) and
   * returns it, so the caller can email it. A new code replaces any earlier.
   */
  createEmailChangeCode(email: string): Promise<string>
  /**
   * Checks the current address's change code without using it up, so the
   * caller can check it again at each step; a wrong one counts as a try.
   */
  checkEmailChangeCode(email: string, code: string): Promise<CodeCheck>
  /**
   * Creates the code that is emailed to a new address and returns it. It is
   * bound to the account and the address, and never looks up whether the
   * address has an account.
   */
  createNewEmailCode(userId: string, newEmail: string): Promise<string>
  /**
   * Changes the signed-in user's address with the code sent to the new one.
   * Needs the session of the current request. `email_in_use` when the address
   * has an account, also when it got one after the code was sent.
   */
  changeEmail(newEmail: string, code: string): Promise<ChangeEmailResult>
  /**
   * The identifiers under which the address's sign-in, deletion and email
   * change codes are stored, so deleting the account or changing the address
   * can remove them.
   */
  codeIdentifiers(email: string): string[]
  /**
   * The start of the identifiers of every code sent to a new address on the
   * user's behalf (it holds that address), for removing them by prefix.
   */
  newEmailCodePrefix(userId: string): string
  /**
   * Signs in with a code and sets the session cookie. An address without an
   * account gets one, with `newUserLocale` as its language.
   */
  signInWithCode(
    email: string,
    code: string,
    newUserLocale: Locale,
  ): Promise<SignInResult>
  /** The current request's session, or null when not signed in. */
  getSession(): Promise<AuthSession | null>
  /** Ends the current session on the server and clears its cookie. */
  signOut(): Promise<void>
  /** The stored language of the account with this address, if any. */
  findLocale(email: string): Promise<Locale | null>
}
