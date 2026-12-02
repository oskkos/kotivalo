## Context

Kotivalo is about to open to landlords outside the team (the Go-live milestone). Nothing in the app or the repo documents how it handles personal data yet (#77).

Users already have self-service export (`features/data-export/`) and account deletion (`features/account/deletion.server.ts`), so the data subject rights need no manual procedure. The app already has:

- a public sign-in page
- a welcome page that every signed-in page redirects to until the user has a name (`_authed.tsx`)
- one email layout, `renderEmail()`, with a support footer

The texts are legal documents of several screens each. They will be read rarely, changed rarely, and read by the user before going live. They are not legal advice and are checked against tietosuoja.fi before opening the app.

## Goals / Non-Goals

**Goals:**

- A privacy notice and terms of use in fi / sv / en, readable without signing in.
- A recorded acceptance of the terms, per user, with the version, and asking again when the version changes.
- Notes where tenant data is typed in, so landlords store less.
- An internal record of processing activities and a subprocessor list in the repo.

**Non-Goals:**

- Automatic deletion of tenant data or of inactive accounts. The landlord decides about tenant data; inactive accounts get a Future ideas issue.
- A cookie banner. The app sets only strictly necessary cookies (session, language, appearance) and has no analytics, so ePrivacy consent isn't needed. The notice says so.
- Switching from Resend to an EU email provider.
- A business name or business ID for the controller.

## Decisions

### The texts are content files, not Paraglide messages

Each language's notice and terms are one TypeScript module in `features/privacy/content/`: `privacy.fi.ts`, `privacy.sv.ts`, `privacy.en.ts`, `terms.fi.ts` and so on. Each exports a typed document: a title, an updated date and sections with headings, paragraphs and lists. Links are given as `{ href, text }` parts, never as HTML strings.

One component, `LegalDocument.tsx`, renders a document with MUI typography. A test checks that the three languages of each document have the same number of sections, the same kinds of blocks and the same links. That catches a section missing from a translation, as `messages.test.ts` does for the messages.

- **Why not Paraglide messages:** about a hundred long keys with formatting inside them, ordered alphabetically by ESLint, would scatter one document's paragraphs across the messages files and make reviewing a version hard.
- **Why not Markdown files:** they would need a parser and a renderer in the bundle, and their links and the support address couldn't be typed.
- **ESLint:** the no-hard-coded-text rule gets an exemption for `src/features/privacy/content/**` only. The page chrome (back link, the acceptance line, buttons) stays in Paraglide messages.
- **The support address and dates** come from `supportAddress(locale)` and `formatDate()`, not typed into the text.
- **The term bank:** the texts use its terms (asunto, vuokralainen, omistaja, jäsen), checked by reading. `scripts/terms/usage.test.ts` covers messages only, and the texts stay outside it.

### Versions

- `TERMS_VERSION` (an integer, starting at 1) and `TERMS_DATE` live in `features/privacy/version.ts`, beside `PRIVACY_DATE`.
- Raising `TERMS_VERSION` asks every user to accept again. Changing the notice changes `PRIVACY_DATE` only, because the notice is information under art. 13, not something agreed to.
- The old text isn't kept in the app. Git history keeps every version, and the version number points to it.

### Where the acceptance is stored

`user` gets two nullable columns: `terms_version` (an integer) and `terms_accepted_at` (`instant()`). They are not a table of their own: one current acceptance per user is all the app reads, and git holds the texts.

The columns are Better Auth `additionalFields` with `input: false`, like `locale` and `colorScheme`. `session.user` then carries `termsVersion`, and `getSignedInUser()` returns `termsAccepted: termsVersion === TERMS_VERSION`. This adds no query to the layout's check.

Writes go through `userRepository`:
- `setName(userId, name, now)` also sets `terms_version` and `terms_accepted_at` in the same `UPDATE`, because the welcome page's save is the acceptance.
- A new `acceptTerms(userId, version, now)` serves the acceptance page.

Both log `privacy.terms_accepted` with `{ version }`; `setName` keeps its own `authentication.name_set` line too.

A deleted account's row keeps its acceptance. That is no personal data, and the anonymisation (`anonymiseStatements`) doesn't need to change.

### The acceptance page and the redirect order

The redirect checks in `_authed.tsx` run in this order:

1. no session → `/sign-in`
2. language reset → reload
3. no name → `/welcome`. The welcome page accepts the terms too, so a new user never sees the acceptance page.
4. `!termsAccepted`, and the path is not `/accept-terms`, `/account` or `/account/delete` → `/accept-terms?redirect=…`

The account pages stay open so a user who doesn't accept can still download their data and delete their account. Their bottom bar and side navigation can lead elsewhere, which then redirects back to the acceptance page; that is acceptable.

`/accept-terms` renders without the side navigation, like `/welcome`. It returns with `safeRedirect()`.

### Public pages

`src/routes/privacy.tsx` and `src/routes/terms.tsx` sit outside `_authed`, beside `sign-in.tsx`, in the reader's language from the cookie or the browser.

The back link uses `?from=` set by the linking page, run through `safeRedirect()`, and falls back to `/sign-in`. `history.back()` isn't used, because a page opened from an email has no history.

The service worker doesn't cache them, as for every page.

### The email footer

`renderEmail()` already takes `appUrl` and `locale`. The footer gets a second line with the two links, in HTML and in plain text (full addresses). The texts are Paraglide messages rendered with `{ locale }`.

### Sign-in data: not collected, or deleted daily

- **No IP address on sessions.** `advanced.ipAddress.disableIpTracking: true` in `platform/auth.server.ts`. Better Auth's `getIP()` then returns nothing, so `session.ip_address` is stored empty.
  - Better Auth's own rate limiter would lose its IP key too. It isn't used, because its HTTP handler isn't mounted.
  - The code-request limit per IP address reads `cf-connecting-ip` itself (`context.server.ts`) and is unaffected.
  - The user agent stays. It isn't read either, but Better Auth has no switch for it, and it identifies a browser version, not a person.
- **The cleanup** is a pure plan with an impure runner, as `CLAUDE.md` asks for scheduled jobs:
  - `src/server/db/cleanup.ts` builds the delete statements for a given `now`.
  - `platform/scheduled.server.ts` is a thin `scheduled` handler: it builds the context's `db` and `log`, runs the statements in one `atomically()` batch and logs the counts.
  - `src/server.ts` exports `scheduled` beside `fetch`.

  It deletes:
  - limit counters whose window started more than `LONGEST_LIMIT_WINDOW_SECONDS` (a day) before the run. A unit test checks that every `LimitRule` in the app is within it, so a longer limit can't be cut short silently.
  - sessions and `verification` rows past `expires_at`
  - invitations past `expires_at`. Every read already ignores them, and a new invitation to the same address replaces an expired one (`property_invitations_property_email`).
- **The schedule:** a cron at `0 3 * * *` (UTC) in `wrangler.jsonc`, top level and `env.production`. The account then has 3 of the free plan's 5 cron triggers.
- **The notice:** a counter's IP address is kept at most two days (a day's window, then the next run).
- **Alternative: hashing IP addresses in the keys.** Rejected: a hashed IPv4 address is still personal data, recoverable by trying every address. With deletion inside two days it adds a key to manage and little protection.
- **Alternative: deleting expired rows on each request.** Rejected: it adds writes to hot paths, and it doesn't run when nobody uses the app.

### The internal documents

Both go in `docs/privacy/`, in English, plain Markdown:

- `record-of-processing.md` (art. 30) covers:
  - the processing activities, controller and processor in turn
  - for each: purposes, categories of data subjects and data, recipients, transfers, retention, security measures
- `subprocessors.md` lists, for Cloudflare and Resend:
  - what each does
  - the region
  - the DPA link
  - the transfer basis:
    - Resend is certified under the EU–US DPF since March 2025, and its DPA has the 2021 SCCs.
    - Cloudflare's DPA uses the DPF, with the SCCs as a fallback.

They are internal: not linked from the app, not in the user guide.

### Notes on the forms

- **Tenancy forms:** the phone and email fields get a `helperText` from a message.
- **Document form:**
  - one `Alert severity="info"` with the visibility note
  - with the kind `lease`, an `Alert severity="warning"` about the personal identity code instead

No new components.

## Risks / Trade-offs

- **[The texts are wrong in law]** → The user reads the Finnish text, which is checked against tietosuoja.fi's guidance before opening the app. The proposal says it isn't legal advice. The Swedish and English texts are translations of the Finnish one, which the notice names as the original.
- **[The controller's name is published]** → The user chose this (Q2). It changes with a new version if a business name is registered.
- **[Existing users are interrupted once]** → It is one page with one button, and there are few users today.
- **[The acceptance redirect costs nothing per page]** → Confirmed: it reads the session, which the layout already loads.
- **[Translated legal texts drift apart]** → The structural test catches missing sections and links, not wording. A new version updates all three in the same commit.
- **[Resend's DPF certification lapses]** → Its DPA falls back to the SCCs. `subprocessors.md` records both, and the notice names both.

## Migration Plan

- One migration adds the two nullable columns. The previous version ignores them, so it is safe before the deploy.
- After the deploy, every existing user lands on `/accept-terms` once.
- Rollback: the old code ignores the columns.

## Open Questions

None. All decisions were made with the user (#77, Q1–Q11).
