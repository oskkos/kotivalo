## Context

The email address is the account's only credential: signing in is a 6-digit code sent to it. Better Auth's `emailOTP` plugin (1.7.30) creates and checks the codes behind the `Auth` interface (`server/auth/auth.ts`, `platform/auth.server.ts`). Its HTTP handler is not mounted, so only our server functions reach it, and they apply our own limits and send the emails.

Account deletion is the pattern to follow: a page of its own (`/account/delete`), a code of its own type, and logic with its dependencies passed in (`features/account/deletion.server.ts`).

What is keyed on the address today:

| Where | Key | After a change |
| --- | --- | --- |
| `user.email` | unique, lowercased | the new address |
| `property_invitations.email` | the invitee's address | left alone |
| `verification.identifier` | `<type>-otp-<address>` | the old address's codes are deleted |
| `rate_limit.key` | `otp-email:<hash>` | left to expire |
| Plus, access, push, reminders, the change history | the user's id | nothing to do |

A session row holds the user's id, and there is no cookie cache, so every device reads the current address on its next request. A push subscription holds the user's id but no session, so ending a session does not end its notifications.

## Goals / Non-Goals

**Goals:**
- A signed-in browser alone can't take over or lock out an account.
- Nobody learns whether an address has an account without reading its mailbox.
- After the change, only the device it was made on is still in.
- Better Auth stays behind `platform/auth.server.ts`, and we write no code-checking of our own.

**Non-Goals:**
- A list of one's devices, or signing them out without changing the address.
- Merging two accounts, or taking over an empty account automatically.
- An "undo" link in the notice. Whoever reads the old mailbox could use it to take the account back, and a mailbox the user is leaving is often one someone else will read.
- Changing the address without access to the old mailbox. That goes to support (decision 8).

## Decisions

### 1. Two codes: the current address first, then the new one

```
 page                          server                                emails
 ────                          ──────                                ──────
 1 send code            ──▶    limit, create current code      ──▶   current address
   enter current code   ──▶    check it (not used up)
 2 give new address     ──▶    check current code again,
                               limits, create new code         ──▶   new address
 3 enter new code       ──▶    check current code again,
                               change the address,
                               clean up (decision 5)           ──▶   notice to old address
```

The order matters. With the current address first, a borrowed session can't make Kotivalo email strangers, and the owner hears of an attempt before anything has happened.

*Alternatives:*
- **Only the new address, plus a notice** (as #222 was written). Takes a minute to steal an account with, and the owner can only ask support to undo it.
- **Requiring a recent sign-in.** The same proof as the code, but it sends the user out of the page and back.
- **Both codes at once**, two fields on one page. Fewer steps, but two similar codes from two mailboxes are easy to mix up, and strangers could be emailed without the first proof.

### 2. The steps keep no state on the server

The page keeps the current address's code in its state and sends it with each later call, and the server checks it each time. Better Auth's `checkVerificationOTP` leaves a right code in place and counts a wrong one as a try, so checking three times is safe. No table or column for "step one done" is needed, and no step can be skipped by calling a server function directly.

The whole change must therefore finish within the current code's 10 minutes. When it doesn't, the result says which code failed (`code: 'current' | 'new'`) and the page goes back to step one with the new address still filled in.

### 3. The codes are Better Auth's `change-email` type

| Code | Identifier in `verification` | Created with | Checked with |
| --- | --- | --- | --- |
| Current address | `change-email-otp-<address>` | `createVerificationOTP` | `checkVerificationOTP` |
| New address | `change-email-otp-<userId>:<new address>` | `createVerificationOTP` | `changeEmailEmailOTP` |

Sign-in uses `sign-in` and deletion `email-verification`, so none of them works in another's place. The two change codes can't be confused either: an address can't contain the `:` after the user's id, because `emailSchema` refuses it. The second form is the identifier Better Auth's own change call looks for, and it ties the code to both the account and the address. Length, validity, tries and hashed storage come from the plugin's options, as for the others.

We create the code with `createVerificationOTP` and send it ourselves, not with Better Auth's `requestEmailChangeEmailOTP`: that one sends nothing to an address with an account and swallows send errors.

`Auth` gets:
- `createEmailChangeCode(email)` and `checkEmailChangeCode(email, code)` for the current address
- `createNewEmailCode(userId, newEmail)`
- `changeEmail(newEmail, code)`, which gives `{ ok: true }` or a failure: a code's, or `email_in_use`
- `newEmailCodePrefix(userId)`, and `codeIdentifiers(email)` also gives the current address's change code
- `AuthSession.id`, the session's row id (not its token), for decision 5

### 4. The address changes through Better Auth's own call

`changeEmail()` calls `changeEmailEmailOTP`, turned on with `changeEmail: { enabled: true }` in the plugin's options. This opens no endpoint, because the handler isn't mounted. The call uses up the code, refuses an address that has an account, and updates `email`.

`checkVerificationOTP` can't check the new address's code: it refuses addresses that have no account.

A taken address comes back in two ways: Better Auth's error, which has a message but no code, and a unique-constraint error when an account is created between its check and its write. Neither is matched by its text. When the call fails with anything but a known code failure, `changeEmail()` looks up whether the address now has an account: if so the answer is `email_in_use`, and otherwise the error is thrown on.

*Alternative:* check the code ourselves against `verification` and update `user` in the same batch as decision 5. It would make the change atomic, but the hashing, try counting and race handling would be ours to keep right.

### 5. Clean up in one batch, after the change

Once the address has changed, one `atomically()` batch deletes:
- the user's sessions except this one (`AuthSession.id`)
- the user's push subscriptions except this browser's
- the old address's codes (`codeIdentifiers(old)`) and the user's other new-address codes (by prefix)

The page passes this browser's push endpoint, as signing out does (`currentSubscription()` in `lib/push.ts`). Without one, all of the user's subscriptions go. A device signed out this way shows its switch off after the next sign-in, because `keepPushOf()` already tells a browser to unsubscribe when the server doesn't have its subscription.

The batch is separate from the address change (decision 4). If it fails, the address stays changed: the failure is logged as `account.email_change_cleanup_failed` at `error`, which opens a Workers Issue, and the notice is still sent. Neither the page's success message nor the notice claims that the devices were signed out; the page says so before the change.

### 6. The same answers whether or not the address has an account

Requesting a code to a new address never looks up the account: it creates and sends the code in every case. The lookup happens only after the right code, when the user has shown they read that mailbox. A stranger who has an account gets an email with a code and can ignore it; it says so, and names nobody.

`email_in_use` is an `AlertReason`, because its text has to explain how to free the address. `email_unchanged` is a `FieldReason`.

### 7. Limits

| Key | Rule | Guards |
| --- | --- | --- |
| `email-change-code:<userId>` | 3 an hour | the current mailbox and the email quota |
| `email-change-new:<userId>` | 5 an hour | strangers' mailboxes; higher, because a typo uses one |
| `otp-email:<hash>` (sign-in's own) | 5 an hour | one mailbox against both kinds of code |

The sign-in key's function moves from private to exported in `sign-in.server.ts`. The order is the user's limit, then the address's. The rules join the check against `LONGEST_LIMIT_WINDOW_SECONDS`.

### 8. A lost mailbox: by hand, with a waiting time

A user who can't open the old mailbox writes to support. The README gets a section, as "Granting Plus by hand" has:
1. Ask the user to change their display name in the app to a word given in the reply. It shows they hold a signed-in session.
2. Write to the old address that a change to the account's address was asked for, and wait 7 days for an objection. A borrowed session passes step 1, so this is what protects the owner.
3. Check that the new address has no account, then update `user.email` and delete the user's sessions, push subscriptions and codes with `wrangler d1 execute`.

A user whose session has ended can't be told apart from a stranger. The README says to refuse the change then.

### 9. The page

`/account/email` is a page, not a dialog, like `/account/delete`: three steps, an explanation and alerts are too long for one. The route is `account_.email.tsx`, its loader gives the number of pending invitations (`listForInvitee`), and its path joins `TERMS_FREE_PATHS`. It reuses `CodeField`, `TextField`, `ReasonAlert` and the deletion page's layout. On the account page, a text link _Vaihda sähköpostiosoite_ goes under the address in the profile card, at least 44 px high; _Muuta nimeä_ stays where it is.

## Risks / Trade-offs

- [Someone whose mailbox has closed can't change the address themselves, although this is when they need it most] → The page points to support before the first step, and the README has the steps. Revisit if it comes up often; a passkey (#58) could then stand in for the old mailbox.
- [On an unlocked phone the mailbox is usually open too, so two codes don't stop that thief] → Nor does anything else that relies on email: they could sign in on their own device as well. The codes protect against a browser left signed in and a stolen cookie.
- [The notice tells the new address to whoever reads the old mailbox] → Accepted. The change was confirmed from that mailbox minutes before, and the address is what helps a user who has forgotten which one they use now.
- [The change and the sign-out are two writes] → Decision 5. The window is one database call.
- [A change sends three emails of Resend's 100 a day] → The limits in decision 7, and changes are rare.
- [Using up the 5 codes of an address blocks its sign-in for an hour] → Already possible from the sign-in page, and here it needs an account and a code from its mailbox.
- [`changeEmailEmailOTP` may behave differently after an upgrade] → The Workers tests run against the real plugin, and cover the code's binding, the taken address and the race.

## Migration Plan

No migration and no new secret or binding. The previous version keeps working with changed addresses, so a rollback needs nothing. A code in flight during a rollback expires in 10 minutes.

## Open Questions

- The waiting time of 7 days and the proofs in decision 8 are a proposal for how the operator works, not something the app enforces. To be confirmed in the proposal's review.
