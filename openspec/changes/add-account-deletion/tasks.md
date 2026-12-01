## 1. A deleted user's name

- [x] 1.1 `schema.ts`: `user.deletedAt = instant('deleted_at')`, nullable. Run `pnpm db:generate` and commit the migration.
- [x] 1.2 `src/server/db/person-name.ts`: `personName()`, a portable `CASE WHEN deleted_at IS NULL THEN name END` that gives `string | null`.
- [x] 1.3 Use `personName()` in every read that shows another person's name. Each type becomes `string | null`.
  - `ownership.history`, `namesFor` and `currentForUser`
  - `properties.deletionCheck`
  - the transaction's `authorName`, the document's `uploaderName` and the rent payment's `recordedBy`
- [x] 1.4 `src/lib/person-name.ts`: `personName(name, options?)`, which shows `null` as `m.deleted_user()`.
  - Use it wherever those names are shown: the ownership page, the owners on the details page, entry, document and rent payment details, the delete-flat dialog, the year summary's _Kenen luvut_ sheet and _Omistajat_ card, the PDF (`pdf-document.ts`, with the PDF's locale) and the data export (`export-files.ts`, with the export's locale).
  - Add `deleted_user` in fi (_Poistettu käyttäjä_), sv (_Raderad användare_) and en (_Deleted user_) with the `translate` skill.
- [x] 1.5 Workers tests in the ownership, transaction, document and rent payment repository tests: a user with `deleted_at` set reads as `null`. A unit test of `personName` in each language.
- [x] 1.6 Vitest for "The year summary names the deleted user in the viewer's language", under describe "A deleted user appears as Poistettu käyttäjä".
- [x] 1.7 Run `pnpm lint`, `pnpm typecheck`, `pnpm test` on the changed test files and `src/messages.test.ts scripts/terms`. If the group goes well over 500 lines, split it: first the schema, the helper and the ownership and year summary reads, then entries, documents and rent payments.

## 2. The deletion code and no session for a deleted account

- [x] 2.1 `server/auth/auth.ts`: add `createDeletionCode(email)` and `checkDeletionCode(email, code)`, which returns `{ ok: true } | { ok: false; failure: SignInFailure }`.
- [x] 2.2 `platform/auth.server.ts`:
  - Implement both with the email OTP plugin's `createVerificationOTP` and `checkVerificationOTP` (type `email-verification`).
  - Add `codeIdentifiers(email)`, which builds the `verification` identifiers of both codes in one place.
  - Add a `databaseHooks.session.create.before` that refuses a user with `deleted_at` set.
- [x] 2.3 Workers tests:
  - a deletion code checks
  - a wrong code, an expired code and the sixth try are refused with their failures
  - a sign-in code is `code_wrong` as a deletion code, and a deletion code is `code_wrong` when signing in
  - a deleted user's sign-in is refused
- [x] 2.4 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/server/platform src/features/authentication`.

## 3. The repository writes

- [x] 3.1 `property.repository.server.ts`:
  - `soleOwnedIds(userId)`: the flats the user has access to as an owner where no other user has an ownership row with a share above 0, archived ones included.
  - `guardedDeleteStatement(userId, propertyId)`, built from the same condition as `deleteGuarded`, which then uses it too.
  - `existing(ids)`.
- [x] 3.2 `user.repository.server.ts`: `anonymiseStatements(userId, email, now, codeIdentifiers)`. The statements:
  - delete the user's access, the invitations they sent and those sent to their address, their codes, sessions and `account` rows
  - update the user row: empty name, `deleted-<userId>@deleted.invalid`, no image, not verified, `deleted_at`
- [x] 3.3 Workers tests in the property and user repository tests:
  - `soleOwnedIds` with a flat owned alone, a co-owned flat, a flat a former owner owned, a membership and an archived flat
  - the anonymising batch leaves no session, access, invitation or code row, and keeps the user's ownership periods and entries
- [x] 3.4 Run `pnpm lint`, `pnpm typecheck` and `pnpm test` on the two repository test files.

## 4. The server functions

- [x] 4.1 `features/account/deletion-email.ts`: `deletionCodeEmail({ to, code, locale, appUrl })` through `renderEmail()`, with its messages in fi, sv and en. A unit test checks the subject, the code and the ignore line in each language.
- [x] 4.2 `features/account/deletion.server.ts`, with the dependencies passed in:
  - `accountDeletion(deps)` returns `{ deleted, staying }` by street address.
  - `requestDeletionCode(deps)`:
    - checks the limit of 3 an hour per user (`account.deletion_limit_reached` at `warn`)
    - creates the code and emails it in the account's language
    - maps an `EmailError` to the sign-in reasons (`account.deletion_code_email_failed` at `error`)
    - logs `account.deletion_code_requested`
  - `deleteAccount(deps, code)` follows design decision 5: check the code (`account.deletion_refused`), `soleOwnedIds` and file keys, one `atomically()` batch, `existing()`, `deleteStoredFiles()` for the gone flats (`account.file_delete_failed`), and `account.deleted` with the flat ids.
- [x] 4.3 `features/account/functions.ts`: `getAccountDeletion` (GET), `requestAccountDeletionCode` and `deleteOwnAccount` (POST). Each checks the session. Add the `code` schema to `schemas.ts`.
- [x] 4.4 `deletion.server.test.ts` (Workers), one test per scenario of "Confirming the account deletion with an emailed code" (the server side), "Flats nobody else has owned go with the account" and "The deleted account is anonymised" ("The erased account keeps no name or address", "Invitations go with the account"):
  - the log lines
  - the R2 files of the deleted flat are gone and the shared flat's are kept
  - a flat that got another owner between the summary and the deletion stays
- [x] 4.5 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/account`.

## 5. The page and the account page section

- [ ] 5.1 `CodeField.tsx`: an optional `label` prop, with sign-in's label as the default.
- [ ] 5.2 `features/account/DeleteAccountPage.tsx` and the route `src/routes/_authed/account.delete.tsx` (or the nested form the router needs):
  - the two lists
  - the download hint linking to `/account#omat-tiedot`, or the section's id
  - the backup note
  - _Lähetä vahvistuskoodi_
  - the code field, _Poista tili pysyvästi_ and Cancel
  - reasons under the field and as alerts
  - `failureReason` on a lost connection
  - on success, navigate to `/sign-in` with `noticeState`
- [ ] 5.3 `SignInPage`: show `NavigationNotice`.
- [ ] 5.4 `AccountPage.tsx`: the section _Poista tili_ with a line and a button to `/account/delete`, after _Omat tiedot_. Write all the page's messages in fi, sv and en with the `translate` skill and have the `term-critic` review any term bank change.
- [ ] 5.5 Component tests: the page with both lists, with neither, the code step and a refused code; the account page's section.
- [ ] 5.6 `e2e/support/account-deletion.ts`: `deleteAccount(page)`. It opens the page, requests the code, reads it from the test inbox and confirms.
- [ ] 5.7 `e2e/account-deletion.spec.ts`, with one describe per requirement:
  - "Deleting one's account": the lists, a user without flats, Cancel, the redirect for a visitor who isn't signed in
  - "Confirming the account deletion with an emailed code": deleting with the code, a wrong code
  - "Flats nobody else has owned go with the account": the flat nobody else owned with Jussi as a member, the co-owned flat
  - "The deleted account is anonymised": the second device signed out, the same address starting a new account, invitations
  - "A deleted user appears as Poistettu käyttäjä": the ownership history, the entry's author, the co-owner taking over the share
  - Update "Opening the account page from the flats list" for _Poista tili_. Add an axe scan of `/account/delete` with `checkAccessibility`.
- [ ] 5.8 CLAUDE.md: the deletion in "Current state", and `account-deletion.ts` in the e2e helpers. README, "Backups and restore": after a restore, anonymise again the accounts deleted since the dump.
- [ ] 5.9 Run `pnpm lint`, `pnpm typecheck`, `pnpm test src/features/account src/features/authentication`, `pnpm test:e2e e2e/account-deletion.spec.ts e2e/account.spec.ts` and `pnpm check:traceability`.

## 6. The user guide

- [ ] 6.1 With the `generate-user-guides` skill, add "Tilin poistaminen" to the account page of the guide.
  - Cite the five requirements and update the citation of "The account page".
  - The capture opens `/account/delete` for a demo account and takes a shot before the code is requested. It never deletes a demo account.
- [ ] 6.2 Run `pnpm guide:check`, `pnpm guide:capture` and `GUIDE_STRICT=1 pnpm guide:build`.

## 7. Full checks, review and archive

- [ ] 7.1 Run `pnpm test`, `pnpm test:e2e`, `pnpm check:traceability` and `pnpm guide:check`; all pass.
- [ ] 7.2 Run the `pr-review` skill and fix its findings.
- [ ] 7.3 `openspec archive add-account-deletion` as the PR's last commit (`docs(openspec): archive add-account-deletion`).
