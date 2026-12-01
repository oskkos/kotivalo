## Context

The decisions behind this change were made with the user before the proposal:
- the account is anonymised, not removed
- a flat is deleted only if nobody else has ever owned it, as in "Deleting a flat"
- a deleted user is shown as _Poistettu käyttäjä_ everywhere, with no number
- the deletion is confirmed with a code sent by email, and happens at once

How the database refers to a user today (`src/server/db/schema.ts`):

```
 user ──┬─ session, account, property_access,          ON DELETE CASCADE
        │  property_invitations.invited_by
        ├─ ownership_periods.user_id                    ON DELETE CASCADE  ← would rewrite co-owners' history
        └─ transactions.created_by, receipts.uploaded_by,                 no action: a DELETE of
           tenancies.created_by, deposit_returns.created_by,              the user row fails
           property_documents.uploaded_by,
           rent_payments.created_by
```

A real `DELETE FROM user` is therefore either refused, or, if the references were changed, it would erase the co-owners' ownership periods. Invitations *to* a user are stored by email address, not by user id. Sign-in codes are stored in Better Auth's `verification` table under an identifier built from the email address.

Signing in uses Better Auth's email OTP plugin behind the `Auth` interface (`server/auth/auth.ts`, `platform/auth.server.ts`). Codes are created with `createVerificationOTP` and emailed by our own server function. Better Auth's HTTP handler is not mounted.

## Goals / Non-Goals

**Goals:**
- A user can delete their account themselves, confirmed with an emailed code.
- Nothing another person needs breaks or changes: the co-owners' ownership periods, entries, files and year summaries stay as they were.
- No personal data of the deleted user stays outside the shared flats' records: their name, email address, sessions, codes and invitations all go.
- A deleted user appears as _Poistettu käyttäjä_ in the viewer's language.

**Non-Goals:**
- A waiting period or a way to undo the deletion.
- An email after the deletion. The address is erased in the same write.
- Erasing the user from the backups. They expire after 30 days, and the page says so.
- Deleting a tenant's data on the tenant's request (#77).
- Handing a flat over to someone when its only current owner leaves. That flat stays readable to its former owners, but no one can change it.

## Decisions

### 1. Anonymise the user row, don't delete it

The deletion keeps the `user` row and:
- sets `deleted_at`
- sets the name to an empty string
- replaces the email address with `deleted-<userId>@deleted.invalid` (`.invalid` is a reserved top-level domain, RFC 2606, so the address never receives mail; it keeps the column `NOT NULL UNIQUE`)
- clears `image` and `email_verified`

Every reference keeps pointing to the row, so no foreign key changes, and the co-owners' records stay intact.

*Alternatives:*
- **Delete the row**, and turn every reference into a nullable column or a shared placeholder user. That needs migrations on six columns. `ownership_periods` would still need a placeholder per person, because a period's split must add up to 100 %, so this is more work for the same result.
- **Keep the name.** The user chose to erase it.

The empty name can't be mistaken for "no display name yet": a user without a name never has access to a flat (the welcome page comes first), and `deleted_at` is the marker anyway.

### 2. `user.deleted_at`, and names as `string | null`

The column is `instant('deleted_at')`, nullable. The migration only adds it, so the previous deploy keeps working.

Every repository read that shows another person's name selects it through one helper in `src/server/db/`, `personName()`. It is a portable `CASE WHEN deleted_at IS NULL THEN name END`, with no SQLite functions, and it gives `null` for a deleted user. The reads that use it:
- `ownership.history`, `namesFor` and `currentForUser`
- `properties.deletionCheck`, which names the other owners
- the transaction's `authorName`, the document's `uploaderName` and the rent payment's `recordedBy`

Their types become `string | null`. The UI shows a name with `personName(name)` from `src/lib/person-name.ts`, which turns `null` into `m.deleted_user()`. The PDF and the data export pass `{ locale }`, because they render in a language of their own. TypeScript then finds every place that shows a name, and a forgotten one is a type error, not a hidden bug.

*Alternative:* store `Poistettu käyttäjä` as the name. It would be in Finnish for Swedish and English viewers, and indistinguishable from a person who calls themselves that.

### 3. The deletion code is Better Auth's `email-verification` OTP

`Auth` gets two methods:
- `createDeletionCode(email)` calls `createVerificationOTP` with the type `email-verification`.
- `checkDeletionCode(email, code)` calls `checkVerificationOTP` with the same type.

The type puts the code under its own identifier (`email-verification-otp-<email>`), apart from sign-in's (`sign-in-otp-<email>`). That means:
- A sign-in code can't delete an account, and a deletion code can't sign in.
- Expiry (10 minutes), the 5 tries and hashed storage are the same as sign-in's, from the plugin's options.
- The failures map to the existing `code_wrong`, `code_expired` and `code_attempts_used`.

`checkVerificationOTP` puts the code back after a successful check, so the anonymising write deletes both identifiers' rows. This works because the app never verifies email addresses: signing in with a code already proves the address. The plugin's `verifyEmailOTP`, which would consume such a code, is never called, and the HTTP handler is not mounted.

*Alternatives:*
- **A table of our own for deletion codes.** It would repeat Better Auth's hashing, expiry and attempt counting.
- **Better Auth's `deleteUser`.** It deletes the row (decision 1) and confirms with an emailed link, not a code.

### 4. A deleted account gets no session

`databaseHooks.session.create.before` in `platform/auth.server.ts` refuses a user whose `deleted_at` is set. Its address can't receive mail, so no one should ever have a code for it. The hook makes sure of it in one place: in local development and tests the capture mailer would show such a code.

### 5. One guarded write, then the files

`deleteAccount` in `features/account/deletion.server.ts` runs these steps:
1. Check the code (decision 3). On failure, log `account.deletion_refused` with the reason and return it.
2. Read the ids of the flats nobody else has owned: `properties.soleOwnedIds(userId)`. A flat counts when the user has access as an owner and no ownership row of another user has a share above 0. This is the same condition `deleteGuarded` uses. Read those flats' file keys too.
3. One `atomically()` batch, built by `users.anonymiseStatements(userId, email, flatIds, now)` with the flat deletes from the property repository:
   - each flat's guarded `DELETE`, with the "nobody else" condition inside the statement, relying on `ON DELETE CASCADE` as "Deleting a flat" does
   - the user's `property_access` rows
   - `property_invitations` sent by the user, or sent to their address
   - `verification` rows under the user's sign-in and deletion identifiers
   - `session` and `account` rows
   - the `user` row's anonymising `UPDATE`
4. Read which of those flats still exist. A flat whose guard failed because someone got a share in between stays, anonymised like any shared flat. Only the gone flats' files are deleted, with `deleteStoredFiles()`. A failed file delete is logged as `account.file_delete_failed` and doesn't undo the deletion, as with a flat.
5. Log `account.deleted` with the deleted flats' ids.

Removing the sessions signs the user out everywhere. Their cookie then points to no session, and the next `getSession()` returns null. The page then navigates to `/sign-in` with the notice, which is passed in the navigation state as `NavigationNotice` does on the flats list.

*Alternative:* call `deleteProperty` once per flat. It would bring a write, a refusal check and a log line per flat, and a failure in the middle would leave half an account.

### 6. The page, not a dialog

The deletion is a page, `/account/delete` under `_authed`. It is too long for a dialog: two lists of flats, the download hint, the backup note and the code step. The page is `<Page width="form">`.

`getAccountDeletion` (GET) returns two lists, by street address and with archived flats included:
- `deleted`: the flats from `soleOwnedIds`
- `staying`: the rest of `listForUser` and `listArchivedForUser`

The code step reuses `CodeField`. It gets a `label` prop so it can show a deletion-code label of its own; sign-in keeps its current label as the default.

The design canvas has no screen for this. The page follows the delete-flat dialog's tone and the sign-in code step's field. _Poista tili pysyvästi_ is an `error`-coloured button, like _Poista pysyvästi_ in the delete-flat dialog.

### 7. Limits and the email

- **Limit:** `requestDeletionCode` allows 3 codes an hour per user (`consumeLimit`, key `deletion-code:<userId>`, which holds no email address). Code requests and deletions are rare, and the email budget is shared with sign-in.
- **The email:** it comes from `deletionCodeEmail()`, which `renderEmail()` builds in the account's language. Its parts:
  - the code in the subject and as `{ code }`
  - how long the code is valid
  - a line saying that, if the user didn't ask for this, they can ignore the email and the account stays
- **Email failures:** an `EmailError` is told to the user with the same reasons as sign-in (`email_quota`, `email_busy`, `email_failed`) and logged as `account.deletion_code_email_failed` at `error`.

## Risks / Trade-offs

- **[A flat left without anyone who can change it]** If the user is the only current owner of a flat someone else owned before, it stays with no owner who has access. Its former owners still see it in their year summaries, and any members still see it, but no one can change it. → The user accepted this. The page lists such a flat under "stays", so the user sees it before deleting.
- **[The deleted user's share stays open]** In a co-owned flat, the deleted user's current share stays in the open period until a co-owner records a new split. → A co-owner can record the split without them (spec scenario). The co-owner's own figures are right in the meantime, because they are computed from their own share.
- **[Backups keep the data for 30 days]** → The page says so, and the privacy notice (#77) will too. Restoring a backup would bring the account back. The restore procedure in the README should get a note to re-run the anonymising for accounts deleted since the dump.
- **[Several names shown as one]** Two deleted users in the same flat look the same. → The user chose this.
- **[The session cookie outlives its session]** The browser keeps an invalid cookie until the next `getSession()`, which treats it as signed out. → Nothing is reachable with it.
- **[Better Auth's identifier format]** The `verification` identifiers `sign-in-otp-<email>` and `email-verification-otp-<email>` are Better Auth internals. → They are built in one helper in `platform/auth.server.ts`. A Workers test checks that no row is left after the deletion, so an upgrade that changes the format fails the test.

## Migration Plan

1. The migration adds `user.deleted_at`, nullable. The running version ignores it.
2. Deploy. No backfill is needed, because no account is deleted yet.
3. Rollback: the previous version runs with the column in place. An account deleted in between stays anonymised, and its sessions are gone, so it still can't sign in.
