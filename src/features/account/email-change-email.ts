// The three emails of an email address change (openspec: account-email), built
// like the deletion code email, in the account's language.
import { supportAddress } from '#/lib/support'
import { m } from '#/paraglide/messages.js'
import type { Locale } from '#/paraglide/runtime.js'
import { SIGN_IN_CODE } from '#/server/auth/auth'
import type { EmailMessage } from '#/server/email/email'
import { renderEmail } from '#/server/email/layout'

interface Options {
  to: string
  /** The account's language. */
  locale: Locale
  /** The app's origin, for the logo. */
  appUrl: string
}

const minutes = SIGN_IN_CODE.validSeconds / 60

/** The code that confirms the change, to the account's current address. */
export function currentAddressCodeEmail(
  options: Options & { code: string },
): EmailMessage {
  const { to, code, locale, appUrl } = options
  return renderEmail({
    to,
    locale,
    appUrl,
    subject: m.email_change_current_subject({ code }, { locale }),
    heading: m.email_change_current_heading({}, { locale }),
    paragraphs: [
      m.email_change_current_intro({}, { locale }),
      { code },
      m.email_change_current_validity({ minutes }, { locale }),
      m.email_change_current_ignore(
        { address: supportAddress(locale) },
        { locale },
      ),
    ],
  })
}

/**
 * The code to the new address. It names nobody, not even the account's
 * current address: a mistyped address can be a stranger's.
 */
export function newAddressCodeEmail(
  options: Options & { code: string },
): EmailMessage {
  const { to, code, locale, appUrl } = options
  return renderEmail({
    to,
    locale,
    appUrl,
    subject: m.email_change_new_subject({ code }, { locale }),
    heading: m.email_change_new_heading({}, { locale }),
    paragraphs: [
      m.email_change_new_intro({}, { locale }),
      { code },
      m.email_change_new_validity({ minutes }, { locale }),
      m.email_change_new_ignore({}, { locale }),
    ],
  })
}

/** The notice to the old address: no code and no button. */
export function emailChangedNoticeEmail(
  options: Options & { newEmail: string },
): EmailMessage {
  const { to, newEmail, locale, appUrl } = options
  return renderEmail({
    to,
    locale,
    appUrl,
    subject: m.email_change_notice_subject({}, { locale }),
    heading: m.email_change_notice_heading({}, { locale }),
    paragraphs: [
      m.email_change_notice_intro({ email: newEmail }, { locale }),
      m.email_change_notice_signin({}, { locale }),
      m.email_change_notice_report(
        { address: supportAddress(locale) },
        { locale },
      ),
    ],
  })
}
