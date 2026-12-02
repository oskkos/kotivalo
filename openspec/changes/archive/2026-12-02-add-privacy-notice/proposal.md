## Why

Kotivalo processes personal data in two roles, and neither is documented (#77):

- **Controller** for its users' own data.
- **Processor** for the data landlords keep about their tenants: names, optional phone numbers and email addresses, and leases that usually hold the tenant's personal identity code.

This is required before the app is opened to landlords outside the team, which is the Go-live milestone. GDPR asks for:

- a privacy notice (art. 13)
- processor terms the landlord agrees to (art. 28)
- a record of processing activities (art. 30)
- retention rules

Users can already export their data and delete their account themselves (#85), so the notice can point to those instead of a manual procedure.

Not legal advice: check the texts against the Finnish Data Protection Ombudsman's guidance (tietosuoja.fi) before opening the app to others.

## What Changes

- **The privacy notice** _Tietosuojaseloste_ at `/privacy`, a public page that needs no sign-in, in Finnish, Swedish and English. It covers:
  - **The controller:** Oskari Kosonen as a private person, with the support address in the reader's language as the contact.
  - **What is collected and why:**
    - email address, display name, language and appearance
    - sessions
    - logs, with user ids only
    - the emails sent
    - the flats' data
  - **Legal basis.**
  - **Retention:**
    - Account data is kept until the user deletes the account.
    - Logs are kept 7 days.
    - Backups are kept 30 days, so deleted data stays in them for 30 days.
  - **Recipients and transfers:**
    - Cloudflare hosts the app, D1 and R2, with the database and files in the EU jurisdiction.
    - Resend sends the app's emails: sign-in and deletion codes, and sharing invitations with the inviter's name and address and the invitee's address. Resend stores them in the US for 30 days. Both companies are certified under the EU–US Data Privacy Framework, with the standard contractual clauses as a fallback.
  - **The user's rights:** _Lataa tiedot_ and _Poista tili_ on the account page, other requests by email, and the right to complain to the Data Protection Ombudsman.
  - **The tenants' data:** the landlord is its controller, and a tenant asks the landlord.
- **The terms of use** _Käyttöehdot_ at `/terms`, public, in all three languages:
  - **The service:** free, provided as is, without warranty.
  - **The tax figures:** an aid, and the user is responsible for their own tax return.
  - **Shutdown:** announced by email at least 30 days ahead, so users can download their data.
  - **Abuse:** the administrator may close an account that abuses the service.
  - **Processor terms (art. 28)** for the data a landlord records about tenants and other people:
    - Kotivalo processes it only to provide the service.
    - The subprocessors are listed.
    - A flat's documents are visible to everyone with access to the flat, members with a 0 % share included.
    - The landlord decides what to store and for how long, with a suggested retention of about six years after a tenancy for tax audits.
    - Kotivalo keeps the data until the landlord deletes it, the flat or the account.
- **Accepting the terms:**
  - **A new user** accepts them on the welcome page together with the display name: "By continuing you accept the terms of use", with links to both pages.
  - **An existing user, or anyone after a new version of the terms,** is sent to an acceptance page `/accept-terms` before any other signed-in page, as the welcome page does today.
  - **What is stored:** the accepted version and the time.
- **Links** to both pages:
  - on the sign-in page
  - on the welcome page
  - on the account page, in the help section
  - in the footer of every email
- **Notes where tenant data is typed in:**
  - **The new tenant and correction forms:** phone and email are needed only if the landlord uses them.
  - **The add and edit document form:** a lease usually holds the tenant's personal identity code, so store it only if needed. The note is stronger when the kind is _Vuokrasopimus_.
- **Sign-in data is kept only as long as it is needed:**
  - **Sessions store no IP address.** Better Auth's `disableIpTracking` is turned on. The app never reads a session's IP address. The limit on code requests per IP address is Kotivalo's own and stays.
  - **A daily scheduled job** (a Cron Trigger on the app's Worker) deletes:
    - limit counters whose window has passed (their keys hold raw IP addresses and hashed email addresses)
    - expired sessions and codes
    - expired sharing invitations (they hold the invitee's email address and are never shown again)

  The notice can then say that IP addresses are kept at most a day.
- **Internal documents** in English in `docs/privacy/`:
  - the record of processing activities (art. 30)
  - the subprocessor list, with links to the DPAs and the transfer basis
- **Not in this change:**
  - Automatic deletion of tenant data or of unused accounts. A new Future ideas issue covers inactive accounts.
  - Switching away from Resend.
  - A business name for the controller. It would mean a new version of both texts.

## Capabilities

### New Capabilities

- `privacy`:
  - the privacy notice and terms pages
  - who can see them
  - where they are linked
  - accepting the terms on the welcome page and on the acceptance page
  - a new terms version asking again

### Modified Capabilities

- `authentication`: "Asking for a display name" also records the acceptance of the terms on saving.
- `support`: "The support address in every email" also puts the links to the privacy notice and the terms in the footer.
- `data-export`: "What the data export contains" puts the accepted terms version and date in the account file.
- `tenancies`: a new requirement, "A note on the tenant's contact details", for the new tenant and correction forms.
- `documents`: a new requirement, "A note on personal identity codes in documents", for the add and edit forms.

## Impact

- **Tables:** `user` gets two nullable columns:
  - `terms_version`, an integer
  - `terms_accepted_at`, an `instant()`

  Null means the user hasn't accepted any version yet. No other table changes.
- **UI screens** (the Design canvas has none of these; the pages follow the account page's cards and typography):
  - **New pages:**
    - `/privacy` and `/terms`, public, readable without signing in, and in the offline-safe layout of the sign-in page
    - `/accept-terms`, signed in
  - **Changed:**
    - the sign-in page: links under the form
    - the welcome page: the acceptance line under the name
    - the account page: links in the help section
    - the new tenant and correction forms: a helper text
    - the document form: a note
- **Code:**
  - **A new `features/privacy/`:**
    - the texts as per-language content files, not Paraglide messages, with an ESLint exemption for that folder only
    - the page components
    - the current terms version
    - the acceptance server function
  - **`_authed.tsx`:** redirects to `/accept-terms` while the user's version is older than the current one.
  - **`WelcomePage` and `display-name.server.ts`:** store the acceptance with the name.
  - **`renderEmail()`:** the footer links.
  - **Messages** in fi, sv and en for the UI around the texts.
- **Platform:**
  - a `scheduled` handler in `src/server.ts` that calls a cleanup function through `platform/`
  - a daily cron in `wrangler.jsonc`, in both the top level and `env.production`. The free plan allows 5 cron triggers per account, and the backup Worker uses 2.
  - `disableIpTracking` in `platform/auth.server.ts`
- **Logging:**
  - `privacy.terms_accepted`, with the version
  - `privacy.expired_data_deleted`, with the row counts per kind
  - `privacy.cleanup_failed` at `error`
- **Data export:** the user's accepted version and time go into the export's own account data.
- **User guide:** a short page or section on privacy and the terms, citing the new requirements.
- **Related:**
  - #77 (closed by this change)
  - #85 (export and deletion, already in)
  - #58 (passkeys: a new kind of personal data later, which would mean a new notice version)
