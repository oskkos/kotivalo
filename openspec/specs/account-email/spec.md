# account-email Specification

## Purpose
How a user changes the email address of their account: codes to the current and the new address, an address that already has an account, signing out the other devices, the notice to the old address, invitations, and the limits.
## Requirements
### Requirement: Changing the account's email address
A signed-in user SHALL be able to change the email address of their account on the page _Vaihda sähköpostiosoite_ at `/account/email`, opened from the account page. The page SHALL take the user through three steps, each shown only when the one before it is done:
1. confirming the change with a code from the current address ("Confirming an email change from the current address")
2. giving the new address
3. confirming the new address with a code sent to it ("Confirming the new email address")

Before the first step the page SHALL show the current address and say that the user's other devices will be signed out and that the user signs in with the new address from then on. The address SHALL NOT change before the third step is done. After it, the user SHALL land on `/account`, still signed in, with a notice that the address was changed, and the page SHALL show the new address. From then on the new address SHALL sign in to the account, and Kotivalo's emails to the user SHALL go to it. The user's flats, shares, plan and everything they have recorded SHALL stay as they were. The old address SHALL no longer sign in to the account: signing in with it SHALL create a new, empty account. Cancel SHALL return to the account page at any step without changing the address.

#### Scenario: Changing the address
- **WHEN** Annika, signed in as `annika@example.com` with the flat `Kuusikuja 3 B 12`, confirms with the code sent to `annika@example.com`, gives `annika.uusi@example.com` and enters the code sent there
- **THEN** she lands on `/account` with the notice that the address was changed, the page shows `annika.uusi@example.com`, and `/` still shows `Kuusikuja 3 B 12`

#### Scenario: Signing in with the new address
- **WHEN** Annika has changed her address to `annika.uusi@example.com`, signs out and signs in with `annika.uusi@example.com`
- **THEN** she is signed in to the same account and sees `Kuusikuja 3 B 12`

#### Scenario: The old address starts a new account
- **WHEN** Annika has changed her address to `annika.uusi@example.com`, and `annika@example.com` signs in
- **THEN** a new account is created, which has no name and no flats, and Annika's account is unchanged

#### Scenario: Cancelling keeps the address
- **WHEN** Annika has confirmed with the code from `annika@example.com`, given `annika.uusi@example.com` and then selects Cancel
- **THEN** she is on `/account`, which shows `annika@example.com`

#### Scenario: The email page needs a signed-in user
- **WHEN** a visitor who is not signed in opens `/account/email`
- **THEN** they are redirected to `/sign-in`

### Requirement: Confirming an email change from the current address
Changing the address SHALL need a code sent to the account's current address, so that a signed-in browser alone isn't enough to take over the account. The code SHALL be emailed in the account's language. The email SHALL say that the address of the account is being changed, that the code must not be given to anyone, and to write to the support address if the recipient didn't ask for it. The code SHALL be 6 digits, valid for 10 minutes and allow 5 wrong tries, like a sign-in code ("Rejecting wrong and expired codes"), and a new code SHALL replace an earlier one.

The server SHALL check this code both before it sends a code to a new address and again when the address is changed. A missing, wrong, expired or used-up code SHALL be refused with its reason (`code_wrong`, `code_expired`, `code_attempts_used`), with no email sent and nothing changed. When the code expires during a later step, the page SHALL return to the first step and keep the new address the user has typed. The code SHALL NOT sign anyone in or delete the account, and a sign-in or deletion code SHALL NOT confirm the change.

The page SHALL say that a user who can no longer open the mailbox of the current address can write to support, and SHALL show the support address ("The support address follows the language"). A failed email SHALL be told as when signing in ("Telling the user when the code email cannot be sent").

#### Scenario: The code goes to the current address
- **WHEN** Annika, whose language is `fi`, requests the code on `/account/email`
- **THEN** `annika@example.com` gets an email in Finnish with a 6-digit code and `tuki@kotivalo.app`, and the page shows the code field

#### Scenario: A wrong current code stops the change
- **WHEN** Annika enters a code that isn't the one sent to `annika@example.com`
- **THEN** the field says the code is wrong, and the page doesn't ask for the new address

#### Scenario: No code to a new address without the current code
- **WHEN** a request to the server asks for a code to `vieras@example.com` from Annika's session, with the current address's code missing or wrong
- **THEN** it is refused, and no email is sent to `vieras@example.com`

#### Scenario: An expired current code stops the change
- **WHEN** Annika requested the current address's code 10 minutes and 1 second ago and enters the right code from `annika.uusi@example.com`
- **THEN** it is refused with the reason `code_expired`, her address is still `annika@example.com`, and the page is back on the first step

#### Scenario: Other codes don't confirm the change
- **WHEN** a sign-in code and a deletion code have been sent to `annika@example.com`, and each is sent to the server as the email change's current code
- **THEN** both are refused with the reason `code_wrong`

#### Scenario: The current code does nothing else
- **WHEN** an email change code has been sent to `annika@example.com`, and it is used to sign in and to delete the account
- **THEN** both are refused with the reason `code_wrong`

#### Scenario: A lost mailbox points to support
- **WHEN** Annika, whose language is `fi`, opens `/account/email`
- **THEN** the page says what to do if she can't open the mailbox of `annika@example.com`, with the link `tuki@kotivalo.app`

### Requirement: Confirming the new email address
The new address SHALL be trimmed and lowercased, and SHALL follow the same rules as when signing in: an empty one SHALL be refused with `email_required` and one that isn't an address with `email_invalid`. The account's current address SHALL be refused with `email_unchanged`. Each reason SHALL be shown under the field, and no email SHALL be sent.

The address SHALL be changed only with a code sent to the new address. The code SHALL have the same length, validity and number of tries as the current address's code. It SHALL work only for the account that requested it and only for the address it was sent to, and SHALL NOT sign anyone in. The email SHALL be in the account's language, and SHALL NOT name the user or their current address, because a mistyped address can be a stranger's. The user SHALL be able to request a new code and to go back and correct the address.

#### Scenario: The current address is not a new one
- **WHEN** Annika, signed in as `annika@example.com`, gives ` Annika@Example.com ` as the new address
- **THEN** the field says that the address is already in use on her account, with the reason `email_unchanged`, and no email is sent

#### Scenario: A malformed new address is refused
- **WHEN** Annika gives `annika@` as the new address
- **THEN** the field shows the reason `email_invalid`, and no email is sent

#### Scenario: A wrong new code changes nothing
- **WHEN** Annika enters a code that isn't the one sent to `annika.uusi@example.com`
- **THEN** the field says the code is wrong, and her address is still `annika@example.com`

#### Scenario: Correcting a mistyped address
- **WHEN** Annika gives `annika.usi@example.com`, goes back, gives `annika.uusi@example.com` and enters the code sent there
- **THEN** her address is `annika.uusi@example.com`

#### Scenario: A new code works only for its own address and account
- **WHEN** Annika's code was sent to `annika.uusi@example.com`, and it is sent to the server to change her address to `toinen@example.com`, or from Jussi's session to change his address to `annika.uusi@example.com`
- **THEN** both are refused with the reason `code_wrong`, and neither address changes

#### Scenario: The new code doesn't sign in
- **WHEN** Annika's code was sent to `annika.uusi@example.com`, and it is entered on the sign-in page for `annika.uusi@example.com`
- **THEN** it is refused with the reason `code_wrong`, and no account is created

#### Scenario: The email to the new address names nobody
- **WHEN** Annika requests a code to `annika.usi@example.com`
- **THEN** the email's subject and text contain neither `Annika` nor `annika@example.com`

### Requirement: A new email address that already has an account
When the new address belongs to another account, the change SHALL be refused with the reason `email_in_use`, but only after the right code from that address has been entered. Until then the page and the server's answers SHALL be the same as for an address without an account, and the code SHALL be emailed in the same way, so that a user can't find out whether an address has an account without access to its mailbox. The refusal SHALL say that the address has a Kotivalo account of its own, and that signing in with it and deleting that account frees the address. Two accounts SHALL NOT end up with the same address, also when the address gets an account between the code and the change.

#### Scenario: The address has an account
- **WHEN** Jussi has the account `jussi@example.com`, and Annika gives `jussi@example.com` as the new address and enters the right code sent there
- **THEN** she sees that the address already has an account and how to free it, her address is still `annika@example.com`, and Jussi's account is unchanged

#### Scenario: Asking for the code doesn't reveal the account
- **WHEN** Annika requests a code to `jussi@example.com`, which has an account, and to `uusi@example.com`, which has none
- **THEN** the server answers both the same way, each address gets the same email, and a wrong code for either is refused with the reason `code_wrong`

#### Scenario: Freeing the address
- **WHEN** Annika signed in with `annika.uusi@example.com` by mistake, which created an empty account, then deletes that account and changes her own account's address to `annika.uusi@example.com`
- **THEN** the change succeeds

#### Scenario: The address gets an account in the meantime
- **WHEN** Annika has the code sent to `annika.uusi@example.com`, an account is created for `annika.uusi@example.com`, and Annika then enters the code
- **THEN** it is refused with the reason `email_in_use`, and her address is still `annika@example.com`

### Requirement: Other devices are signed out after an email change
Changing the address SHALL end every other session of the user and remove the push subscriptions of their other devices, so that someone who had got in before loses access and gets no more notifications. The session the change was made in SHALL continue, and this browser's push subscription SHALL stay. Pending sign-in, deletion and email change codes of the old address SHALL stop working.

If this fails after the address has changed, the address SHALL stay changed, and the failure SHALL be logged as `account.email_change_cleanup_failed` at `error` with the user id.

#### Scenario: The other device is signed out
- **WHEN** Annika is signed in on her phone and her laptop and changes her address on the phone
- **THEN** the laptop's next page load sends her to `/sign-in`, and the phone stays signed in

#### Scenario: Notifications continue only on this device
- **WHEN** Annika has push notifications on on her phone and her laptop, Jussi on his phone, and Annika changes her address on her phone
- **THEN** her phone's subscription and Jussi's stay, and her laptop's is removed

#### Scenario: A device without notifications keeps none of them
- **WHEN** Annika has push notifications on on her phone only and changes her address on her laptop
- **THEN** no push subscription of hers remains

#### Scenario: Codes sent to the old address stop working
- **WHEN** a deletion code was sent to `annika@example.com`, and Annika then changes her address to `annika.uusi@example.com`
- **THEN** the deletion code is refused, and no code for `annika@example.com` is stored

#### Scenario: The sign-out fails after the change
- **WHEN** Annika's address has been changed and ending the other sessions fails
- **THEN** her address is `annika.uusi@example.com`, the notice goes to `annika@example.com`, and `account.email_change_cleanup_failed` is logged at `error` without an address

### Requirement: The notice to the old email address
After the change Kotivalo SHALL email a notice to the old address, in the account's language. It SHALL say that the address of the Kotivalo account was changed, name the new address, say that signing in now needs the new address, and ask the recipient to write to the support address if they didn't make the change. It SHALL contain no code and no link that changes anything. When the notice can't be sent, the change SHALL stay, the user SHALL NOT see an error, and the failure SHALL be logged as `account.email_change_notice_failed` at `error` without an address.

#### Scenario: The old address is told
- **WHEN** Annika, whose language is `fi`, changes her address from `annika@example.com` to `annika.uusi@example.com`
- **THEN** `annika@example.com` gets an email in Finnish that names `annika.uusi@example.com` and `tuki@kotivalo.app`

#### Scenario: A refused change sends no notice
- **WHEN** Annika's change is refused because a code was wrong or the address has an account
- **THEN** `annika@example.com` gets no notice

#### Scenario: The notice can't be sent
- **WHEN** Annika's address has been changed and sending the notice fails with `EmailError` `quota`
- **THEN** she sees that the address was changed, and `account.email_change_notice_failed` is logged with the failure `quota` and no address

### Requirement: Invitations when the email address changes
A pending invitation SHALL stay with the address it was sent to ("Accepting a flat invitation"). Changing the address SHALL NOT change any invitation: one sent to the old address SHALL no longer be shown to the user, and one sent to the new address SHALL be shown to them after the change. Invitations the user has sent SHALL stay. When the user has pending invitations to the current address, `/account/email` SHALL say so, and that they should be answered before the change.

#### Scenario: A pending invitation is mentioned before the change
- **WHEN** Jussi has invited `annika@example.com` to `Koivupolku 7 A 4`, and Annika opens `/account/email`
- **THEN** the page says that she has a pending invitation, with a link to the flats list

#### Scenario: No pending invitations
- **WHEN** Annika has no pending invitations and opens `/account/email`
- **THEN** the page says nothing about invitations

#### Scenario: An invitation to the old address stays there
- **WHEN** Jussi has invited `annika@example.com` to `Koivupolku 7 A 4`, and Annika changes her address to `annika.uusi@example.com` without answering
- **THEN** her flats list doesn't show the invitation, and Jussi's Sharing page still lists `annika@example.com` and not `annika.uusi@example.com`

#### Scenario: An invitation to the new address appears
- **WHEN** Jussi has invited `annika.uusi@example.com` to `Koivupolku 7 A 4`, and Annika changes her address to `annika.uusi@example.com`
- **THEN** her flats list shows the invitation, and she can accept it

### Requirement: Limiting email change codes
A user SHALL be able to request at most 3 codes an hour to their current address and at most 5 codes an hour to new addresses. A code to a new address SHALL also count toward the 5 sign-in codes an hour for that address ("Limiting code requests"), whichever account asks, so that the two together can't flood a mailbox. A request over a limit SHALL be refused with the reason `limit_reached`, without an email, and SHALL be logged as `account.email_change_limit_reached` at `warn` without an address.

#### Scenario: The fourth code to the current address is refused
- **WHEN** Annika has requested 3 codes to `annika@example.com` on `/account/email` in the last hour and requests another
- **THEN** it is refused with the reason `limit_reached`, and no email is sent

#### Scenario: The sixth code to new addresses is refused
- **WHEN** Annika has requested codes to 5 different new addresses in the last hour and requests one to a sixth
- **THEN** it is refused with the reason `limit_reached`, and no email is sent

#### Scenario: Sign-in codes and change codes share the address's limit
- **WHEN** 5 sign-in codes were requested for `annika.uusi@example.com` in the last hour, and Annika requests an email change code to it
- **THEN** it is refused with the reason `limit_reached`, and no email is sent

