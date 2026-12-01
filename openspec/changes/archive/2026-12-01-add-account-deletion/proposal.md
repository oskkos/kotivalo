## Why

A user can't delete their Kotivalo account. They need to be able to leave the app and answer their own data subject request (#77) without writing to support. This is the second half of #85. The data export (the first half) is already in, so a user can take their data before deleting.

Deleting an account can't simply cascade. Co-owners need the user's past ownership periods for their own tax figures. Entries, documents and rent payments the user recorded in a shared flat belong to that flat's bookkeeping. Today `ownership_periods.user_id` cascades on a deleted user, which would silently change the other owners' shares, and six `created_by` / `uploaded_by` columns would refuse the delete outright.

## What Changes

- **Deleting one's account** from the account page: a section _Poista tili_ with a button that opens the page _Poista tili_ (`/account/delete`). The page:
  - says what is deleted and what stays
  - lists the flats that will be deleted
  - lists the flats that stay with other people
  - suggests downloading one's data first
  - sends a confirmation code by email. The account is deleted only once the code is entered. The code is good for 10 minutes and allows five wrong tries, like a sign-in code, but it is a code of its own: a sign-in code can't delete an account, and a deletion code can't sign in. Code requests are limited per user.
- **Flats nobody else has ever owned are deleted**, with all their data and files, as when deleting a flat (openspec: properties). Members with a 0 % share lose them.
- **Every other flat stays.** The user's access to it ends. Their past and current ownership periods, entries, receipts, documents, rent payments and deposit returns in it stay. Everyone else then sees the user as _Poistettu käyttäjä_ ("Deleted user") everywhere a name is shown. A co-owner can record a new split of ownership without the deleted user.
- **The account is anonymised, not removed.** The user row stays so that those records keep pointing to it. The name and email address are erased, and the row is marked deleted. Sessions, sign-in data and invitations go: the user's own invitations and the invitations sent to their address. Every device is signed out. The address can sign up again later, as a new, empty account.
- **Immediate, no waiting period.** The emailed code is the confirmation. The page says that backups keep the deleted data for 30 days.
- **Not in this change:** the tax rate setting from the canvas's Account sketch (left out of #85: 30 % and 34 % are set by law, #19); an email after the deletion; deleting a tenant's data on the tenant's request (#77).

## Capabilities

### New Capabilities

- `account-deletion`: deleting one's account with an emailed code, which flats are deleted and which stay, how the account is anonymised, and how a deleted user appears to others.

### Modified Capabilities

- `account`: "The account page" also shows the _Poista tili_ section.

## Impact

- **Tables:** `user` gets a nullable `deleted_at` (`instant()`). No other table changes. The `ON DELETE` rules stay as they are, because the user row is never deleted.
- **UI screens:**
  - **Account page** (`/account`): a _Poista tili_ section at the end, above Sign out.
  - **New page** _Poista tili_ (`/account/delete`): the summary, the code request and the code field.
  - **Sign-in page:** a notice after the deletion.
  - **Design canvas:** the Account screen (`Tili.dc.html`) has no deletion row, and no screen exists for the new page. The page follows the delete-flat dialog's wording and the sign-in code step's code field.
- **Code:**
  - **`features/account/`:**
    - the deletion's server functions and its logic with Workers tests: summary, code request, deletion
    - the page and its route
    - the code email
  - **`server/auth/auth.ts` and `platform/auth.server.ts`:**
    - creating and checking a deletion code
    - refusing a session to a deleted account
  - **Repositories:**
    - which flats the user is the only owner of, ever
    - the anonymising write, in one `atomically()` batch with the flats' guarded deletes
    - every read that shows another person's name gives `null` for a deleted user, which the UI shows as _Poistettu käyttäjä_: ownership history and owners, entries' author, documents' uploader, rent payments' recorder, the year summary's people, the PDF and the data export
  - **`CodeField.tsx`:** a label of its own, for reuse outside sign-in.
  - **Messages** in fi, sv and en.
- **Logging:**
  - `account.deletion_code_requested`
  - `account.deletion_refused` (wrong, expired or used-up code)
  - `account.deleted` (with the ids of the deleted flats)
  - `account.file_delete_failed`
- **Limits:**
  - Each code request sends an email (Resend free plan: 100 a day). Requests are limited to 3 per hour per user.
  - The R2 files of the deleted flats are removed after the database write, in batches of 1,000 keys, as when deleting a flat.
- **User guide:** a section on deleting one's account on the account page's guide page.
- **Related:** #85 (this is part 2; it closes the issue apart from the tax setting, which is left out), #77 (data subject requests).
