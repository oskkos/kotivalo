The Finnish texts are drafted in `drafts/privacy.fi.md` and `drafts/terms.fi.md` in this change folder, and the user reviews them with the proposal. Groups 4 and 5 turn them into content files as they stand, then translate them. The `drafts/` folder is deleted in the archive commit.

## 1. Storing the acceptance

- [x] 1.1 `schema.ts`: add to `user`, both nullable:
  - `termsVersion = integer('terms_version')`
  - `termsAcceptedAt = instant('terms_accepted_at')`

  Run `pnpm db:generate` and commit the migration.
- [x] 1.2 `features/privacy/version.ts`: `TERMS_VERSION = 1`, `TERMS_DATE` and `PRIVACY_DATE`, both ISO dates.
- [x] 1.3 `platform/auth.server.ts`: add `termsVersion` to `additionalFields`: a number, not required, `input: false`. `server/auth/auth.ts`: `termsVersion: number | null` on the session's user.
- [x] 1.4 `user.repository.server.ts`:
  - `setName(userId, name, now)` also sets `terms_version = TERMS_VERSION` and `terms_accepted_at = now`, in the same `UPDATE`.
  - Add `acceptTerms(userId, version, now)`.
- [x] 1.5 Workers tests in `user.repository.server.test.ts`:
  - `setName` stores the version and time
  - `acceptTerms` overwrites an older version
  - a new user has both null
- [x] 1.6 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/authentication src/server/platform`.

## 2. The server functions

- [x] 2.1 `display-name.server.ts`: after `setName`, log `privacy.terms_accepted` with `{ version }`.
  - A Workers test for "Saving the name accepts the terms": the stored version and time, and the log line.
  - A Workers test for "A refused name accepts nothing", under describe "Accepting the terms".
- [x] 2.2 `features/privacy/acceptance.server.ts`: `acceptCurrentTerms(deps)` stores `TERMS_VERSION` and logs `privacy.terms_accepted`.
  - `features/privacy/functions.ts`: the server function `acceptTerms`, which checks the session itself.
  - Workers tests: the version is stored; an unsigned call throws.
- [x] 2.3 `getSignedInUser()` returns `termsAccepted: session.user.termsVersion === TERMS_VERSION`. Nothing reads it yet.
- [x] 2.4 Run `pnpm lint`, `pnpm typecheck` and `pnpm test` on the changed test files.

## 3. Sign-in data kept only as long as needed

- [x] 3.1 `platform/auth.server.ts`: `advanced.ipAddress.disableIpTracking: true`.
  - A Workers test for "A new session has no IP address": sign in with a `cf-connecting-ip` / `x-test-client-ip` header, and the session row's `ip_address` is empty.
  - The code-request limit per IP still refuses the fourth request in a minute (the existing test stays green).
- [x] 3.2 `platform/limits.server.ts`: `LONGEST_LIMIT_WINDOW_SECONDS = 86400`. A unit test collects every exported limit rule and checks each `windowSeconds` is within it. The rules are `CODE_REQUEST_LIMITS`, the client log's, the deletion code's and the sharing limits.
- [x] 3.3 `src/server/db/cleanup.ts`: `cleanupStatements(db, now)` returns the four deletes:
  - `rate_limit` with `window_start <= now - LONGEST_LIMIT_WINDOW`
  - `session`, `verification` and `property_invitations` with `expires_at <= now`
- [x] 3.4 `platform/scheduled.server.ts`: `runCleanup(env, now)`.
  - It builds `db` and `log` as the request context does, runs the statements with `atomically()` and logs `privacy.expired_data_deleted` with `{ limits, sessions, codes, invitations }`.
  - On a throw, it logs `privacy.cleanup_failed` at `error` with the error.
  - `src/server.ts` exports `scheduled(controller, env, ctx)`, which calls it with `ctx.waitUntil`.
- [x] 3.5 `wrangler.jsonc`: `"triggers": { "crons": ["0 3 * * *"] }` at the top level and in `env.production`. Run `pnpm cf-typegen` if the types change. `src/wrangler-config.test.ts` checks that production has the cron.
- [x] 3.6 Workers tests in `src/server/platform/scheduled.server.test.ts`, under describe "Sign-in data is kept only as long as it is needed": "Expired data is deleted", "Valid data is kept" and a failure logging `privacy.cleanup_failed`.
- [x] 3.7 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/server src/features/authentication src/wrangler-config.test.ts`.

## 4. The privacy notice page

- [x] 4.1 `features/privacy/content/types.ts`: a `LegalDocument` type made of:
  - a title
  - an updated date
  - sections, each a heading and blocks; a block is a paragraph or a list, made of text and link parts
- [x] 4.2 `features/privacy/content/privacy.fi.ts` from `drafts/privacy.fi.md`, as it stands.
  - `privacy.sv.ts` and `privacy.en.ts` translated with the `translate` skill's sources for the terms.
  - The support address from `supportAddress(locale)`, the date from `PRIVACY_DATE`.
- [x] 4.3 (not needed: the rule covers only `.tsx` files and the content is `.ts`) `eslint.config.js`: exempt `src/features/privacy/content/**` from the no-hard-coded-text rule, and only that folder.
- [x] 4.4 `features/privacy/LegalDocumentView.tsx`:
  - renders a document in `<Page width="page">` with the theme's typography
  - has a back link from `?from=` through `safeRedirect()`, falling back to `/sign-in`

  `features/privacy/content/content.test.ts` checks that the three languages of each document have the same sections, block kinds and links.
- [x] 4.5 `src/routes/privacy.tsx`: a public route outside `_authed`. Add the chrome messages (back link, page title) in fi, sv and en.
- [x] 4.6 Playwright `e2e/privacy.spec.ts`, describe "The privacy notice": the two scenarios, with the language set by the cookie for Swedish, and `checkAccessibility`.
- [x] 4.7 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/privacy src/messages.test.ts scripts/terms` and `pnpm test:e2e e2e/privacy.spec.ts`. If the group goes well over 500 lines without the texts, move the Swedish and English texts into a commit of their own right after it.

## 5. The terms page

- [x] 5.1 `features/privacy/content/terms.fi.ts` from `drafts/terms.fi.md`, as it stands, and `terms.sv.ts` and `terms.en.ts` translated. The version's date comes from `TERMS_DATE`.
- [x] 5.2 `src/routes/terms.tsx`, a public route.
- [x] 5.3 Playwright in `e2e/privacy.spec.ts`, describe "The terms of use": the two scenarios.
- [x] 5.4 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/privacy` and `pnpm test:e2e e2e/privacy.spec.ts`.

## 6. The links and the email footer

- [x] 6.1 `features/privacy/LegalLinks.tsx`: the two links, with `?from=` set to the current path.
  - Use it under the sign-in page's form.
  - Use it in the account page's help and support section.
- [x] 6.2 `renderEmail()`: a second footer line with the privacy notice and terms links. In the HTML they are links; in the plain text, full addresses. The messages are rendered with `{ locale }`.
  - A unit test in `layout.test.ts` for "The footer links to the privacy notice and the terms", under "The support address in every email".
- [x] 6.3 Playwright in `e2e/privacy.spec.ts`, describe "Links to the privacy notice and the terms": "Opening the privacy notice from the sign-in page" and "Opening the terms from the account page".
- [x] 6.4 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/server/email src/features/privacy src/features/account src/features/authentication src/messages.test.ts scripts/terms`, and `pnpm test:e2e e2e/privacy.spec.ts e2e/sign-in.spec.ts e2e/account.spec.ts`.

## 7. Accepting the terms

- [x] 7.1 `WelcomePage.tsx`: the acceptance line under the name field, with `LegalLinks` inline. The messages in fi, sv and en.
- [x] 7.2 `features/privacy/AcceptTermsPage.tsx` and `src/routes/_authed/accept-terms.tsx`:
  - The page has the text, `LegalLinks`, _Hyväksy käyttöehdot_ and a link to `/account`.
  - Accepting returns through `safeRedirect()`.
  - An accepted user is redirected to `/`.
  - The messages in fi, sv and en.
- [x] 7.3 `_authed.tsx`:
  - After the name check, redirect to `/accept-terms?redirect=…` while `!user.termsAccepted`, except on `/accept-terms`, `/account` and `/account/delete`.
  - `AuthedLayout` renders `/accept-terms` without the side navigation, like `/welcome`.
- [x] 7.4 e2e:
  - `signIn` in `e2e/support/sign-in.ts` keeps working, because a new account accepts on `/welcome`.
  - An e2e helper or test hook to give an existing account an older terms version. A test-only route behind the capture transport, like the test inbox, or a fresh account whose `terms_version` is reset through it.
- [x] 7.5 Playwright, describe "Accepting a new version of the terms": the four scenarios, with "A new version asks again" set up through the 6.4 hook.
  - Add the welcome page scenario "The welcome page links to the terms" to the existing describe "Asking for a display name".
- [x] 7.6 Run `pnpm lint`, `pnpm typecheck`, the changed Vitest files, `pnpm test:e2e e2e/privacy.spec.ts e2e/welcome.spec.ts` (or wherever the welcome tests are), and `pnpm check:traceability`.

## 8. The notes on the forms

- [x] 8.1 Tenancy forms: `helperText` on the phone and email fields of the new tenant and correction forms. The message is in fi, sv and en.
- [x] 8.2 `DocumentForm.tsx`: an info `Alert` with the visibility note, which becomes a warning `Alert` about the personal identity code when the kind is `lease`. The messages are in fi, sv and en.
- [x] 8.3 Playwright:
  - "A note on the tenant's contact details", in the tenancies e2e spec
  - "A note on personal identity codes in documents", in the documents e2e spec
- [x] 8.4 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/messages.test.ts scripts/terms`, and the two e2e specs.

## 9. The data export

- [x] 9.1 `export.server.ts`: the user's `terms_version` and `terms_accepted_at`.
  - `export-files.ts`: two columns in the account file, with their headings in fi, sv and en, empty when null.
- [x] 9.2 Tests:
  - Vitest for "The accepted terms are in the account file", under "What the data export contains"
  - the existing export tests updated for the new columns
- [x] 9.3 Run `pnpm lint`, `pnpm typecheck` and `pnpm test src/features/data-export`.

## 10. The internal documents

- [x] 10.1 `docs/privacy/record-of-processing.md` (art. 30), in English: the controller's activities and the processor's activities, each with purposes, data subjects, data categories, recipients, transfers, retention and security measures.
- [x] 10.2 `docs/privacy/subprocessors.md`: Cloudflare and Resend, with what each does, the region, the DPA link and the transfer basis (DPF, with the SCCs as a fallback).
- [x] 10.3 `CLAUDE.md`, in "Current state":
  - the privacy notice and terms
  - `features/privacy/`
  - the acceptance redirect
  - the content files' lint exemption
  - `docs/privacy/`

  Also add a line under "Domain rules that shape the code": a new kind of personal data updates the notice and the record of processing, and a change to what is agreed raises `TERMS_VERSION`.
- [x] 10.4 Update `openspec/config.yaml` if its summary of CLAUDE.md needs the new rule.

## 11. The user guide

- [x] 11.1 Use the `generate-user-guides` skill: a short section on privacy and the terms, on the account guide page or a page of its own, citing the new `privacy` requirements. Add the tenancy and document note requirements to the pages that already cover those forms, or to `not-in-guide.json` with a reason.
- [x] 11.2 Run `pnpm guide:check`, `pnpm guide:capture` and `GUIDE_STRICT=1 pnpm guide:build`.

## 12. Review and archive

- [x] 12.1 Run the full `pnpm test`, `pnpm test:e2e` and `pnpm check:traceability`.
- [ ] 12.2 Run the `pr-review` skill and fix what it finds.
- [ ] 12.3 `openspec archive add-privacy-notice`, deleting `drafts/` in the same commit, as the PR's last commit.
