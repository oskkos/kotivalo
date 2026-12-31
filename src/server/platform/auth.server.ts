// The `Auth` behind the request context (src/server/auth/auth.ts), built on
// Better Auth. Created per request: the D1 binding exists only while a request
// is handled. Better Auth's HTTP handler (/api/auth/*) is not mounted; the
// app calls these methods from server functions, which apply our own limits
// (openspec/changes/add-email-sign-in/design.md, decision 1).
//
// `minimal` is Better Auth without Kysely, which the Drizzle adapter doesn't
// need: it keeps Kysely and its database dialects out of the Worker's bundle.
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { isAPIError } from 'better-auth/api'
import { betterAuth } from 'better-auth/minimal'
import { emailOTP } from 'better-auth/plugins/email-otp'
import { tanstackStartCookies } from 'better-auth/tanstack-start'
import { eq } from 'drizzle-orm'
import { DEFAULT_COLOR_SCHEME, toColorScheme } from '#/lib/color-scheme'
import { baseLocale, isLocale, type Locale } from '#/paraglide/runtime.js'
import {
  SIGN_IN_CODE,
  type Auth,
  type AuthUser,
  type ChangeEmailResult,
  type CodeCheck,
  type SignInFailure,
  type SignInResult,
} from '#/server/auth/auth'
import { account, session, user, verification } from '#/server/db/schema'
import type { Logger } from '#/server/log/log'
import type { Db } from './db.server'
import { addLogContext } from './log-context.server'

const DAY = 24 * 60 * 60

export interface AuthOptions {
  db: Db
  /** Signs session cookies; BETTER_AUTH_SECRET. */
  secret: string
  /** The app's origin, e.g. https://kotivalo.example. */
  baseURL: string
  /** The current request's headers (cookies, client IP). */
  headers: () => Headers
  /** Logs account creation; see src/server/log/log.ts. */
  log?: Logger
  /**
   * Receives Better Auth's response headers (Set-Cookie). In the app the
   * TanStack Start cookie plugin already forwards them; tests use this to
   * carry the session cookie to the next call.
   */
  onResponseHeaders?: (headers: Headers) => void
}

const FAILURES: Record<string, SignInFailure> = {
  INVALID_OTP: 'code_wrong',
  OTP_EXPIRED: 'code_expired',
  TOO_MANY_ATTEMPTS: 'code_attempts_used',
}

/** How Better Auth stores a code: `<type>-otp-<email>` in `verification`. */
const CODE_TYPES = {
  signIn: 'sign-in',
  deletion: 'email-verification',
  emailChange: 'change-email',
} as const

/** The `verification` identifiers of an address's sign-in and deletion codes. */
export function codeIdentifiers(email: string): string[] {
  const address = email.toLowerCase()
  return Object.values(CODE_TYPES).map((type) => `${type}-otp-${address}`)
}

/**
 * The identifier of the codes sent to new addresses for a user: Better Auth's
 * own change call looks for `change-email-otp-<userId>:<new address>`.
 */
export function newEmailCodePrefix(userId: string): string {
  return `${CODE_TYPES.emailChange}-otp-${userId}:`
}

function failureOf(error: unknown): SignInFailure | undefined {
  return isAPIError(error) ? FAILURES[String(error.body?.code)] : undefined
}

function toLocale(value: unknown): Locale {
  return typeof value === 'string' && isLocale(value) ? value : baseLocale
}

export function createAuth(options: AuthOptions): Auth {
  // The language for an account created during this request; set by
  // signInWithCode before Better Auth creates the user.
  let newUserLocale: Locale = baseLocale

  const auth = betterAuth({
    baseURL: options.baseURL,
    secret: options.secret,
    database: drizzleAdapter(options.db, {
      provider: 'sqlite',
      schema: { user, session, account, verification },
    }),
    advanced: {
      database: { generateId: 'uuid' },
      // A session stores no IP address (openspec: privacy). The code request
      // limit reads cf-connecting-ip itself (context.server.ts).
      ipAddress: { disableIpTracking: true },
    },
    // Our own limits in D1 (platform/limits.server.ts) apply in the server
    // functions; Better Auth's limiter covers only its HTTP handler.
    rateLimit: { enabled: false },
    // No cookie cache: a cached session would keep working for its lifetime
    // after signing out (spec: "A signed-out session cookie no longer
    // works"). Each check is one D1 read.
    session: {
      expiresIn: 30 * DAY,
      updateAge: DAY,
    },
    user: {
      additionalFields: {
        locale: {
          type: 'string',
          required: true,
          input: false,
          defaultValue: baseLocale,
        },
        colorScheme: {
          type: 'string',
          required: true,
          input: false,
          defaultValue: DEFAULT_COLOR_SCHEME,
        },
        reminderEmails: {
          type: 'boolean',
          required: true,
          input: false,
          defaultValue: true,
        },
        termsVersion: {
          type: 'number',
          required: false,
          input: false,
        },
        whatsNewSeen: {
          type: 'string',
          required: false,
          input: false,
        },
      },
    },
    databaseHooks: {
      // A deleted account gets no session. Its address can't receive mail, so
      // nobody should have a code for it; this makes sure in one place.
      session: {
        create: {
          before: async (created) => {
            const row = await options.db
              .select({ deletedAt: user.deletedAt })
              .from(user)
              .where(eq(user.id, created.userId))
              .get()
            return row?.deletedAt ? false : { data: created }
          },
        },
      },
      user: {
        create: {
          before: (newUser) =>
            Promise.resolve({ data: { ...newUser, locale: newUserLocale } }),
          after: (created) => {
            options.log?.info('authentication.account_created', {
              userId: created.id,
              locale: newUserLocale,
            })
            return Promise.resolve()
          },
        },
      },
    },
    plugins: [
      emailOTP({
        // Only the server-side call changeEmailEmailOTP; no endpoint is open.
        changeEmail: { enabled: true },
        otpLength: SIGN_IN_CODE.length,
        expiresIn: SIGN_IN_CODE.validSeconds,
        allowedAttempts: SIGN_IN_CODE.attempts,
        storeOTP: 'hashed',
        // Codes are created with createVerificationOTP and emailed by the
        // caller: Better Auth's own sending swallows errors, and we need
        // EmailError to tell the user what went wrong.
        sendVerificationOTP: () =>
          Promise.reject(
            new Error(
              'Sign-in codes are sent by the caller of createSignInCode',
            ),
          ),
      }),
      // Must stay last: it forwards Set-Cookie to TanStack Start.
      tanstackStartCookies(),
    ],
  })

  const toUser = (u: {
    id: string
    email: string
    name: string
    locale?: unknown
    colorScheme?: unknown
    termsVersion?: unknown
    whatsNewSeen?: unknown
  }): AuthUser => ({
    id: u.id,
    email: u.email,
    name: u.name,
    locale: toLocale(u.locale),
    colorScheme: toColorScheme(u.colorScheme),
    termsVersion: typeof u.termsVersion === 'number' ? u.termsVersion : null,
    whatsNewSeen: typeof u.whatsNewSeen === 'string' ? u.whatsNewSeen : null,
  })

  /** Checks a code of an address that has an account, without using it up. */
  async function checkCode(
    email: string,
    type: (typeof CODE_TYPES)[keyof typeof CODE_TYPES],
    code: string,
  ): Promise<CodeCheck> {
    try {
      await auth.api.checkVerificationOTP({
        body: { email: email.toLowerCase(), type, otp: code },
      })
      return { ok: true }
    } catch (error) {
      const failure = failureOf(error)
      if (failure === undefined) {
        throw error
      }
      return { ok: false, failure }
    }
  }

  return {
    createSignInCode: (email) =>
      auth.api.createVerificationOTP({
        body: { email: email.toLowerCase(), type: CODE_TYPES.signIn },
      }),

    createDeletionCode: (email) =>
      auth.api.createVerificationOTP({
        body: { email: email.toLowerCase(), type: CODE_TYPES.deletion },
      }),

    checkDeletionCode: (email, code) =>
      checkCode(email, CODE_TYPES.deletion, code),

    createEmailChangeCode: (email) =>
      auth.api.createVerificationOTP({
        body: { email: email.toLowerCase(), type: CODE_TYPES.emailChange },
      }),

    checkEmailChangeCode: (email, code) =>
      checkCode(email, CODE_TYPES.emailChange, code),

    createNewEmailCode: (userId, newEmail) =>
      auth.api.createVerificationOTP({
        body: {
          email: `${userId}:${newEmail.toLowerCase()}`,
          type: CODE_TYPES.emailChange,
        },
      }),

    async changeEmail(newEmail, code): Promise<ChangeEmailResult> {
      const address = newEmail.toLowerCase()
      try {
        const { headers } = await auth.api.changeEmailEmailOTP({
          body: { newEmail: address, otp: code },
          headers: options.headers(),
          returnHeaders: true,
        })
        options.onResponseHeaders?.(headers)
        return { ok: true }
      } catch (error) {
        const failure = failureOf(error)
        if (failure !== undefined) {
          return { ok: false, failure }
        }
        // Better Auth's refusal of a taken address has a message and no code,
        // and a taken address that appears between its check and its write is
        // a constraint error. Neither is matched by its text: ask instead.
        const taken = await options.db
          .select({ id: user.id })
          .from(user)
          .where(eq(user.email, address))
          .limit(1)
        if (taken.length > 0) {
          return { ok: false, failure: 'email_in_use' }
        }
        throw error
      }
    },

    codeIdentifiers,

    newEmailCodePrefix,

    async signInWithCode(email, code, locale): Promise<SignInResult> {
      newUserLocale = locale
      try {
        const { headers, response } = await auth.api.signInEmailOTP({
          body: { email: email.toLowerCase(), otp: code },
          headers: options.headers(),
          returnHeaders: true,
        })
        options.onResponseHeaders?.(headers)
        addLogContext({ userId: response.user.id })
        return { ok: true, user: toUser(response.user) }
      } catch (error) {
        const failure = failureOf(error)
        if (failure === undefined) {
          throw error
        }
        return { ok: false, failure }
      }
    },

    async getSession() {
      const { headers, response } = await auth.api.getSession({
        headers: options.headers(),
        returnHeaders: true,
      })
      options.onResponseHeaders?.(headers)
      if (!response) {
        return null
      }
      // Every later line of this request names the user.
      addLogContext({ userId: response.user.id })
      return {
        id: response.session.id,
        user: toUser(response.user),
        expiresAt: response.session.expiresAt,
      }
    },

    async signOut() {
      const { headers } = await auth.api.signOut({
        headers: options.headers(),
        returnHeaders: true,
      })
      options.onResponseHeaders?.(headers)
    },

    async findLocale(email) {
      const rows = await options.db
        .select({ locale: user.locale })
        .from(user)
        .where(eq(user.email, email.toLowerCase()))
        .limit(1)
      const row = rows.at(0)
      return row ? toLocale(row.locale) : null
    },
  }
}
