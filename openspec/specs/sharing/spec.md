# sharing Specification

## Purpose
Sharing a flat, one flat at a time: the owner invites a person by email, the invitee accepts or declines after signing in with that address, and the owner can cancel invitations and remove members, who can also leave. Owners are the people with a current ownership share above 0 % (openspec: ownership); everyone else with access is a member. Invitation limits protect the email quota.
## Requirements
### Requirement: Inviting a user to a flat
A flat's owner SHALL be able to invite a person to the flat by email address on the flat's Sharing page. The invitation SHALL be emailed to that address in the recipient's language: the stored language of the account with that address, or the inviter's language when there is no account. The email SHALL name the inviter together with the inviter's verified email address and ask the recipient to sign in to Kotivalo with the invited address. Its link SHALL open Kotivalo in the email's language ("Choosing the language before sign-in"). Its subject SHALL NOT contain the inviter's name, which anyone can choose. The email SHALL NOT reveal whether the address has an account. Email addresses SHALL be compared case-insensitively. Inviting an address that already has access or already has a pending invitation to the flat SHALL be refused, and so SHALL inviting from a user who is not the flat's owner. If the email can't be sent, the invitation SHALL NOT be saved and the user SHALL see why, as when sending a sign-in code fails.

#### Scenario: Inviting an address sends an invitation
- **WHEN** Annika, the owner of `Kuusikuja 3 B 12`, invites `Jussi@Example.com`
- **THEN** an email is sent to `jussi@example.com` with a subject that doesn't contain her name and a text that names "Annika (anna@example.com)", and the Sharing page lists `jussi@example.com` as invited

#### Scenario: The invitation email is in the recipient's language
- **WHEN** Annika, whose language is `fi`, invites `jussi@example.com`, whose account's language is `sv`
- **THEN** the email's subject and text are the Swedish messages

#### Scenario: The invitation's link opens in the email's language
- **WHEN** a person without an account, who has chosen no language, opens the link of an invitation email written in English
- **THEN** the front page is in English

#### Scenario: A user who already has access is not invited again
- **WHEN** Annika invites her own address, or the address of a member of the flat
- **THEN** it is refused with the reason `invitation_already_member`, and no email is sent

#### Scenario: An address with a pending invitation is not invited twice
- **WHEN** Annika invites `jussi@example.com` again while the first invitation is pending
- **THEN** it is refused with the reason `invitation_already_pending`, and no email is sent

#### Scenario: A member can't invite
- **WHEN** Jussi, a member of `Kuusikuja 3 B 12`, sends an invitation for that flat to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and no email is sent

### Requirement: Accepting a flat invitation
A user signed in with an invited address SHALL see each pending invitation at the top of the flats list, with the inviter's name and the flat's street address and city, and SHALL be able to accept it. Accepting SHALL give the user access to the flat as a `member` and remove the invitation. An invitation SHALL be valid for 30 days. It SHALL be shown to and accepted by only a user whose email address is the invited address. Accepting SHALL be refused when the user already has access to 100 flats.

#### Scenario: Accepting an invitation shows the flat in the list
- **WHEN** Annika invites `jussi@example.com` to `Kuusikuja 3 B 12`, and Jussi signs in with that address, sees "Annika shared Kuusikuja 3 B 12, Tampere with you" and accepts
- **THEN** Jussi's list shows `Kuusikuja 3 B 12`, and the invitation is no longer shown

#### Scenario: An invitation is only for the invited address
- **WHEN** the user `toinen@example.com` opens `/`, or sends the acceptance of an invitation for `jussi@example.com` to the server
- **THEN** the invitation is not shown, and the acceptance is refused with the reason `invitation_not_found`

#### Scenario: An expired invitation can't be accepted
- **WHEN** Jussi accepts an invitation created 30 days and 1 second ago
- **THEN** it is refused with the reason `invitation_not_found`, and Jussi has no access to the flat

#### Scenario: Accepting is refused at the flat limit
- **WHEN** Jussi, who has access to 100 flats, accepts an invitation
- **THEN** it is refused with the reason `property_limit_reached`, the invitation stays pending, and Jussi still has 100 flats

### Requirement: Declining a flat invitation
An invited user SHALL be able to decline an invitation. Declining SHALL remove it, and the flat SHALL NOT appear in their list.

#### Scenario: Declining removes the invitation
- **WHEN** Jussi declines the invitation to `Kuusikuja 3 B 12`
- **THEN** Jussi's list doesn't show the invitation or the flat, and Annika's Sharing page no longer lists `jussi@example.com`

### Requirement: Cancelling a flat invitation
A flat's owner SHALL be able to cancel a pending invitation on the Sharing page. A cancelled invitation SHALL no longer be shown to the invitee or accepted.

#### Scenario: A cancelled invitation can't be accepted
- **WHEN** Annika cancels the invitation for `jussi@example.com`, and Jussi then accepts it from a list loaded before the cancellation
- **THEN** it is refused with the reason `invitation_not_found`, and Jussi has no access to the flat

### Requirement: Listing who has access to a flat
Every user with access to a flat SHALL be able to open its Ownership and sharing page from the flat's details page ("The flat details page"): its owners line and its menu. The page SHALL list the users with access by name, the user themselves as "You", each with their role (owner or member), and the pending invitations by email address. A flat MAY have several owners: everyone with a current ownership share above 0 % (see "Roles follow the current shares"). A user without access SHALL see that the flat was not found, as for any flat they can't access.

#### Scenario: The Sharing page lists people and invitations
- **WHEN** Annika (owner) has shared `Kuusikuja 3 B 12` with Jussi (member) and invited `liisa@example.com`, and Jussi opens the flat's Ownership and sharing page
- **THEN** it lists "Annika · Owner", "You · Member" and `liisa@example.com` as invited

#### Scenario: Another user can't open the Sharing page
- **WHEN** a user without access opens `/properties/<id of Annika's flat>/sharing`
- **THEN** they see that the flat was not found

### Requirement: Removing access to a flat
An owner of a flat SHALL be able to remove a member's access on the Ownership and sharing page. The flat SHALL then disappear from the removed user's list and SHALL behave for them as if it didn't exist, except that a user who had a share above 0 % in it on some day SHALL keep it in their year summary (openspec: year-summary, "A former owner's year summary"). A member SHALL NOT be able to remove anyone. No one SHALL be able to remove an owner's access, their own included, other than through an ownership change that takes the owner's share to 0 %.

#### Scenario: The owner removes a member
- **WHEN** Annika removes Jussi's access to `Kuusikuja 3 B 12`
- **THEN** Jussi's list no longer shows the flat, and opening its edit page shows that the flat was not found

#### Scenario: A member can't remove access
- **WHEN** Jussi, a member, sends the removal of Annika's or another member's access to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing changes

#### Scenario: The owner can't remove their own access
- **WHEN** Annika sends the removal of her own access to `Kuusikuja 3 B 12` to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and she keeps her access

#### Scenario: An owner can't remove another owner
- **WHEN** Annika and Jussi own 50 % each, and Annika sends the removal of Jussi's access to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and Jussi keeps his access and share

### Requirement: Leaving a shared flat
A member SHALL be able to leave a flat on its Ownership and sharing page. The flat SHALL then disappear from their list. A member who had a share above 0 % in it on some day SHALL keep it in their year summary (openspec: year-summary, "A former owner's year summary"). An owner SHALL NOT be able to leave; their share must first go to others through an ownership change.

#### Scenario: A member leaves a flat
- **WHEN** Jussi leaves `Kuusikuja 3 B 12`
- **THEN** he lands on `/`, which no longer shows the flat, and Annika's Sharing page no longer lists him

#### Scenario: The owner can't leave
- **WHEN** Annika sends leaving `Kuusikuja 3 B 12` to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and she keeps her access

### Requirement: Limiting invitations
A flat SHALL have at most 10 pending invitations, and a user SHALL be able to send at most 20 invitations in 24 hours, counted from their first invitation in that window. An invitation over either limit SHALL be refused with a message, and no email SHALL be sent. The daily limit protects the email quota shared with sign-in codes.

**No Playwright test:** reaching the limits needs 11 or 21 invitations, each sending an email; Workers tests cover both limits with the server functions.

#### Scenario: The 11th pending invitation is refused
- **WHEN** a flat has 10 pending invitations and its owner invites another address
- **THEN** it is refused with the reason `invitation_limit_reached`, and no email is sent

#### Scenario: The 21st invitation in a day is refused
- **WHEN** a user who has sent 20 invitations, to any of their flats, within 24 hours of the first of them sends another
- **THEN** it is refused with the reason `invitation_daily_limit_reached`, and no email is sent

### Requirement: Granting recording rights to a member
An owner of a flat SHALL be able to grant a member of it recording rights with the switch *Saa kirjata* on the member's row of the Ownership and sharing page ("Listing who has access to a flat"), and to revoke them with the same switch. The switch SHALL be off for a member who was never granted the right. Any owner SHALL be able to grant and revoke, also a right another owner granted. The page SHALL show the right to everyone with access: a member with it is listed as *Jäsen · saa kirjata*, and only owners see the switch.

Granting or revoking SHALL be refused with the reason `sharing_owner_only` when sent by a member, and with the reason `recording_rights_member_only` when sent for a user who is an owner of the flat or has no access to it. Nothing SHALL change when refused. A granted right SHALL take effect on the member's next request.

The right SHALL end when the member's access ends ("Removing access to a flat", "Leaving a shared flat"); a member invited again SHALL start without it. The right SHALL also end when an owner becomes a member ("Roles follow the current shares").

Granting SHALL be logged as `sharing.recording_granted` and revoking as `sharing.recording_revoked`, with the flat's and the member's ids.

#### Scenario: An owner grants recording rights
- **WHEN** Annika owns `Kuusikuja 3 B 12` and Jussi is its member, and Annika turns on *Saa kirjata* on Jussi's row
- **THEN** Jussi has recording rights on `Kuusikuja 3 B 12`, the page lists him as *Jäsen · saa kirjata*, and `sharing.recording_granted` is logged

#### Scenario: An owner revokes recording rights
- **WHEN** Jussi has recording rights on `Kuusikuja 3 B 12` and Annika turns off *Saa kirjata* on his row
- **THEN** Jussi has no recording rights on it, is listed as *Jäsen*, and `sharing.recording_revoked` is logged

#### Scenario: Another owner revokes the right
- **WHEN** Annika and Pekka own `Kuusikuja 3 B 12` with 50 % each, Annika granted Jussi recording rights, and Pekka turns off *Saa kirjata* on Jussi's row
- **THEN** Jussi has no recording rights on `Kuusikuja 3 B 12`

#### Scenario: A member can't grant recording rights
- **WHEN** Jussi, a member of `Kuusikuja 3 B 12`, sends granting recording rights to Liisa, another member, to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and Liisa has no recording rights

#### Scenario: A member sees the right but no switch
- **WHEN** Jussi has recording rights on `Kuusikuja 3 B 12` and opens its Ownership and sharing page
- **THEN** he is listed as *Jäsen · saa kirjata*, and the page shows no *Saa kirjata* switch

#### Scenario: Recording rights are only for members
- **WHEN** Annika and Pekka own `Kuusikuja 3 B 12` with 50 % each, and Annika sends granting recording rights to Pekka to the server
- **THEN** it is refused with the reason `recording_rights_member_only`, and nothing changes

#### Scenario: A member invited again starts without the right
- **WHEN** Jussi had recording rights on `Kuusikuja 3 B 12`, Annika removed his access, and Jussi accepts a new invitation to it
- **THEN** Jussi is a member without recording rights

### Requirement: What a member with recording rights may do
Wherever another spec lets an owner of a flat record its data (the list in "What a read-only flat allows", an improvement's deduction choice among them), a member with recording rights SHALL be able to do the same, with the same pages, actions and checks, and SHALL see the same actions an owner who can record sees. Whether they can record at a given time SHALL follow the owners' plan ("Recording on a flat shared with a member"). Where another spec says that a member can't record something, it SHALL mean a member without recording rights.

A member with recording rights SHALL NOT be able to change the flat's ownership, invite, cancel invitations, remove members, delete the flat, or grant or revoke recording rights; each SHALL stay refused with the reason `sharing_owner_only`.

Where another spec shows a member a note that only owners record (on the Entries, documents, Tenancy, month's payments, charge amounts and usage charges pages), a member without recording rights SHALL see instead a note that they can't record on the flat and that an owner can give them recording rights.

#### Scenario: A member with recording rights logs an entry
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, Jussi is its member with recording rights, and he logs an expense of `45,00` in *Vesimaksu* from its Entries page
- **THEN** the entry is saved for `Kuusikuja 3 B 12`, with Jussi as the person in its change history

#### Scenario: A member with recording rights records a rent payment
- **WHEN** Jussi has recording rights on `Kuusikuja 3 B 12`, which has a current tenancy at 89000 cents, and he records a payment of 89000 cents for January 2027 dated `2027-01-03`
- **THEN** the payment is saved and January 2027 is paid

#### Scenario: A member with recording rights sets the financing charge treatment
- **WHEN** Jussi has recording rights on `Kuusikuja 3 B 12` and sets its financing charge treatment to capitalised from `2027-01-01`
- **THEN** the treatment is saved

#### Scenario: A member with recording rights can't change ownership
- **WHEN** Jussi has recording rights on `Kuusikuja 3 B 12` and sends Annika 50 % and Jussi 50 % from `2027-01-01` to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and the ownership doesn't change

#### Scenario: A member with recording rights can't invite
- **WHEN** Jussi has recording rights on `Kuusikuja 3 B 12` and sends an invitation to `liisa@example.com` to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and no invitation is sent

#### Scenario: A member without recording rights sees how to get them
- **WHEN** Liisa is a member of `Kuusikuja 3 B 12` without recording rights and opens its Entries page
- **THEN** its entries are listed, there is no add button, and the page says that she can't record on the flat and that an owner can give her recording rights

