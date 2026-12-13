## ADDED Requirements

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
