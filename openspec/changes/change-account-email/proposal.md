## Why

A user can't change the email address of their account (#222). The address is how they sign in, where every email goes and what sharing invitations match, so someone whose work address or internet provider's address ends loses the account: their session lasts 30 days from its last use, and after that the code goes to a mailbox they can't open. Correcting one's data is also a right the privacy notice promises, and today it needs support.

## What Changes

- **A page _Vaihda sähköpostiosoite_** (`/account/email`), opened from the address on the account page. It has three steps:
  1. a code sent to the **current** address confirms that the account's owner is asking
  2. the new address, which then gets a code of its own
  3. the code from the new address changes the address
- **Why a code to the current address too**, which #222 didn't ask for: the address is the account's only credential. With a code to the new address alone, anyone holding a signed-in browser could move the account to their own mailbox and lock the owner out. Deleting the account already needs a code to its address, and this is as serious.
- **A lost mailbox goes to support.** The page says so and shows the support address, and the README gets the steps for changing an address by hand.
- **An address that already has an account is refused only after its code is right.** The page acts the same until then, so nobody learns which addresses have accounts. The refusal tells how to free the address: sign in with it and delete that account. This will happen, because signing in with the new address by mistake creates an empty account.
- **Other devices are signed out**, and their push notifications end. The address works like a password here, and a session renews for as long as it is used, so someone who once got in would otherwise stay. The device the change is made on stays signed in and keeps its notifications.
- **A notice goes to the old address** after the change. It names the new address and the support address. It is also what helps a user who later signs in with the old address and finds an empty account.
- **Invitations stay with the address they were sent to.** Pending ones to the old address can no longer be accepted by this user, and the page says so before the change. They are not moved, because the inviter's Sharing page would then show the new address. Pending invitations to the new address appear on the flats list after the change. Invitations the user has sent are unaffected.
- **Limits:** 3 codes an hour to the current address and 5 an hour to new addresses per user. A code to a new address also counts toward that address's 5 an hour of sign-in codes.
- **The page stays open without accepting new terms**, like the account page and the deletion page, because it is how a user corrects their data.

Not in this change: a page that lists and signs out one's devices, merging two accounts, and an "undo" link in the notice.

## Capabilities

### New Capabilities

- `account-email`: changing the account's email address with codes to the current and the new address, an address that already has an account, signing out the other devices, the notice to the old address, invitations, and the limits.

### Modified Capabilities

- `account`: "The account page" shows the way to change the address.
- `account-deletion`: "The deleted account is anonymised" also removes pending email change codes, which hold the new address.
- `privacy`: "The privacy notice" names the new emails, the right to change the address and that a device's push subscription ends when the address is changed on another device. "Sign-in data is kept only as long as it is needed" covers the new codes. "Accepting a new version of the terms" leaves `/account/email` open.

## Impact

- **Tables:** none added or altered, and no migration. `user.email` is updated, rows of `session`, `push_subscriptions` and `verification` are deleted, and the new codes are stored in `verification`.
- **UI screens:** the account page's profile card and the new page `/account/email`. The Design canvas has no screen for changing the address; the page follows `/account/delete` and the sign-in code step.
- **Code:**
  - `server/auth/auth.ts` and `platform/auth.server.ts`: the codes and the change itself through Better Auth's `emailOTP`, and the session's id
  - `features/account/`: the logic, server functions, three emails, the page and its route
  - `features/authentication/user.repository.server.ts`: the writes after the change, and the codes a deletion removes
  - `features/reminders/push-subscription.repository.server.ts`: removing the other devices' subscriptions
  - `src/lib/reasons.ts`: `email_unchanged` and `email_in_use`
  - `routes/_authed.tsx`: the terms exception
- **Emails:** a change sends three (two codes and the notice) of Resend's 100 a day.
- **Logging:** `account.email_change_code_requested`, `account.email_change_refused`, `account.email_changed`, and the limits and failures, with no addresses.
- **Privacy:** no new kind of personal data and no new subprocessor. The notice (`PRIVACY_DATE`) and `docs/privacy/record-of-processing.md` change; `TERMS_VERSION` stays.
- **Docs:** the guide pages _Aloitus_ and _Tietosuoja_ in fi, sv and en, the README and `docs/agents/current-state.md`.
