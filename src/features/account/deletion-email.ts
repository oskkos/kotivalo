// The email that carries the code confirming an account deletion
// (openspec: account-deletion), built like the sign-in code email.
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'
import { SIGN_IN_CODE } from '#/server/auth/auth'
import type { EmailMessage } from '#/server/email/email'
import { renderEmail } from '#/server/email/layout'

/** The code is in the subject too, as in the sign-in email. */
export function deletionCodeEmail(options: {
  to: string
  code: string
  /** The account's language. */
  locale: Locale
  /** The app's origin, for the logo. */
  appUrl: string
}): EmailMessage {
  const { to, code, locale, appUrl } = options
  return renderEmail({
    to,
    locale,
    appUrl,
    subject: m.deletion_email_subject({ code }, { locale }),
    heading: m.deletion_email_heading({}, { locale }),
    paragraphs: [
      m.deletion_email_intro({}, { locale }),
      { code },
      m.deletion_email_validity(
        { minutes: SIGN_IN_CODE.validSeconds / 60 },
        { locale },
      ),
      m.deletion_email_ignore({}, { locale }),
    ],
  })
}
