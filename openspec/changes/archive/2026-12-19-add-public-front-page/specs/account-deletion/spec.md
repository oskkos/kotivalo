## MODIFIED Requirements

### Requirement: Confirming the account deletion with an emailed code
The account SHALL be deleted only with a confirmation code sent to the account's email address. Requesting the code on the page _Poista tili_ SHALL email it in the account's language and SHALL show the code field and a button _Poista tili pysyvästi_. The code SHALL be 6 digits, valid for 10 minutes and allow 5 wrong tries, like a sign-in code ("Rejecting wrong and expired codes"), and a new code SHALL replace an earlier one. A deletion code SHALL NOT sign anyone in, and a sign-in code SHALL NOT delete an account. A wrong, expired or used-up code SHALL be refused with its reason under the field (`code_wrong`, `code_expired`, `code_attempts_used`), and nothing SHALL be deleted. A failed email SHALL be told as when signing in ("Telling the user when the code email cannot be sent"). A user SHALL be able to request at most 3 codes an hour; a fourth SHALL be refused with the reason `limit_reached`, without an email.

#### Scenario: Deleting with the emailed code
- **WHEN** Annika requests the code on `/account/delete`, enters the 6-digit code from the email sent to `annika@example.com` and selects _Poista tili pysyvästi_
- **THEN** she lands on `/sign-in` with the notice that her account was deleted, opening `/` shows the front page, and opening `/account` sends her to `/sign-in`

#### Scenario: A wrong code deletes nothing
- **WHEN** Annika enters a code that isn't the one sent
- **THEN** the field says the code is wrong, she stays signed in, and her account and flats are unchanged

#### Scenario: An expired code deletes nothing
- **WHEN** Annika enters the code 11 minutes after requesting it
- **THEN** it is refused with the reason `code_expired`, and nothing is deleted

#### Scenario: A sign-in code doesn't delete the account
- **WHEN** a sign-in code has been sent to `annika@example.com`, and Annika sends it to the server as the deletion code
- **THEN** it is refused with the reason `code_wrong`, and nothing is deleted

#### Scenario: A deletion code doesn't sign in
- **WHEN** a deletion code has been sent to `annika@example.com`, and it is entered on the sign-in page for `annika@example.com`
- **THEN** it is refused with the reason `code_wrong`

#### Scenario: The fourth code request in an hour is refused
- **WHEN** Annika has requested 3 deletion codes in the last hour and requests another
- **THEN** it is refused with the reason `limit_reached`, and no email is sent
