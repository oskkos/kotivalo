## ADDED Requirements

### Requirement: Recording on a flat shared with a member
A member with recording rights ("Granting recording rights to a member") SHALL be able to record on the flat when at least one of its owners can record on it: Plus covers the flat ("Flats covered by Plus"), or an owner without Plus has it active ("Flats over the free tier's limit"). When no owner can record on it, the flat SHALL be read-only for the member too, and their recording SHALL be refused with the reason `flat_read_only` ("What a read-only flat allows").

The member's own Plus SHALL NOT make the flat recordable, as Plus covers only flats its holder owns. The flat SHALL NOT count toward the member's limit ("The free tier's flat limit"), and the member's archiving it SHALL NOT change whether they can record on it.

A member without recording rights SHALL NOT be able to record, and their recording SHALL be refused with the reason `sharing_owner_only` as before.

**No Playwright test:** the states come from other users' plans and shares; Workers tests cover each against the one table of plan cases, and the browser tests of "What a member with recording rights may do" and "Read-only and covered flats in the app" show them.

#### Scenario: A member records on a covered flat
- **WHEN** Annika has Plus and owns `Kuusikuja 3 B 12` alone, Jussi, without Plus, is its member with recording rights, and he sends a new entry for it
- **THEN** the entry is saved

#### Scenario: A member records on the owner's active flat
- **WHEN** Annika, without Plus, owns only `Koivupolku 7 A 4`, Jussi is its member with recording rights, and he sends a new entry for it
- **THEN** the entry is saved

#### Scenario: A flat read-only for its owner is read-only for the member
- **WHEN** Annika, without Plus, has chosen `Kuusikuja 3 B 12` as her active flat, `Koivupolku 7 A 4`, which she owns alone, is read-only for her, and Jussi, its member with recording rights, sends a new entry for `Koivupolku 7 A 4`
- **THEN** it is refused with the reason `flat_read_only`, and nothing is stored

#### Scenario: The member's own Plus doesn't open the flat
- **WHEN** `Koivupolku 7 A 4` is read-only for Annika, its only owner, and Jussi, its member with recording rights, has Plus and sends a new entry for it
- **THEN** it is refused with the reason `flat_read_only`

#### Scenario: One owner who can record is enough
- **WHEN** Annika and Pekka, neither with Plus, own `Koivupolku 7 A 4` with 50 % each, it is read-only for Annika and active for Pekka, and Jussi, its member with recording rights, sends a new entry for it
- **THEN** the entry is saved

#### Scenario: The flat doesn't count toward the member's limit
- **WHEN** Jussi, without Plus, owns `Rantatie 12 C 30` alone and is a member with recording rights of `Koivupolku 7 A 4`, which Annika, without Plus, owns alone and has active
- **THEN** Jussi can record on both flats, and only `Rantatie 12 C 30` counts toward his limit

#### Scenario: A member without the right is refused
- **WHEN** Annika has Plus and owns `Kuusikuja 3 B 12`, and Liisa, its member without recording rights, sends a new entry for it
- **THEN** it is refused with the reason `sharing_owner_only`

## MODIFIED Requirements

### Requirement: Read-only and covered flats in the app
The flats list SHALL mark cards with chips:
- *Vain luku* on a flat the user can't record on: a flat that is read-only for them ("Flats over the free tier's limit"), a flat they are a member of without recording rights ("Granting recording rights to a member"), and a flat they are a member of with recording rights that none of its owners can record on ("Recording on a flat shared with a member")
- *Plus* on a flat that Plus covers, for a user without Plus of their own (a Plus holder's flats are all covered, so the chip would say nothing)

A flat SHALL show at most one chip; *Vain luku* SHALL win. The archived section's cards ("Archived flats on the flats list") SHALL show neither chip.

The details page of a flat the user can't record on SHALL start with a band *Vain luku* that says why:
- read-only by the user's own plan: that the free tier records on one flat and that the flat's data stays readable, with *Valitse aktiiviseksi* while the choice is open ("Choosing the active flat")
- a member without recording rights: that they can see the flat's data and that an owner can give them recording rights on the Ownership and sharing page
- a member with recording rights whose owners can't record on the flat: that the flat is read-only for its owners on the free tier, so recording is closed for the member too

On an archived flat that is read-only by the user's own plan, the archived band SHALL say that archived flats are read-only on the free tier, instead of a second band.

Wherever another spec shows an owner an action that records the flat's data (the blocked list in "What a read-only flat allows"), a user who can't record on the flat SHALL NOT see it. Examples: *Merkitse maksetuksi*, *Lisää dokumentti*, End tenancy and Add tenant in the menu, and the add, change, undo and delete actions on the flat's pages. A page whose add button is left out SHALL say that the flat is read-only in its place, or, for a member without recording rights, the note of "What a member with recording rights may do". The actions that stay allowed SHALL stay visible.

#### Scenario: A read-only flat's card is marked
- **WHEN** Annika has chosen `Kuusikuja 3 B 12`, `Koivupolku 7 A 4` is read-only for her, and she opens `/`
- **THEN** the card of `Koivupolku 7 A 4` shows *Vain luku*, and the card of `Kuusikuja 3 B 12` doesn't

#### Scenario: A covered flat's card shows Plus
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, and Jussi, a co-owner without Plus, opens `/`
- **THEN** the card of `Kuusikuja 3 B 12` shows *Plus* for Jussi, and not for Annika

#### Scenario: A member's flat without the right is marked read-only
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, and Liisa, its member without recording rights and without Plus, opens `/`
- **THEN** the card of `Kuusikuja 3 B 12` shows *Vain luku* and no *Plus*

#### Scenario: A member with the right sees no read-only chip
- **WHEN** Annika, without Plus, owns only `Koivupolku 7 A 4`, and Jussi, its member with recording rights, opens `/`
- **THEN** the card of `Koivupolku 7 A 4` shows no *Vain luku*

#### Scenario: The details page of a read-only flat
- **WHEN** `Koivupolku 7 A 4`, with a current tenancy, is read-only for Annika, and she opens its details page
- **THEN** the page starts with the band *Vain luku*, shows no *Merkitse maksetuksi* and no *Lisää dokumentti*, and the menu has no End tenancy and no Add tenant but has Edit flat, Ownership and sharing, *Arkistoi asunto* and *Poista asunto*

#### Scenario: The band for a member without recording rights
- **WHEN** Liisa, a member of `Kuusikuja 3 B 12` without recording rights, opens its details page
- **THEN** the page starts with the band *Vain luku*, which says that an owner can give her recording rights, and shows no *Merkitse maksetuksi*

#### Scenario: The band when the owners can't record
- **WHEN** `Koivupolku 7 A 4` is read-only for Annika, its only owner, and Jussi, its member with recording rights, opens its details page
- **THEN** the page starts with the band *Vain luku*, which says that the flat is read-only for its owners, and shows no *Lisää dokumentti*

#### Scenario: The entries page of a read-only flat
- **WHEN** `Koivupolku 7 A 4` is read-only for Annika and she opens its Entries page
- **THEN** its entries are listed, and in place of the add button the page says that the flat is read-only

#### Scenario: A co-owner who can record sees the actions
- **WHEN** `Kuusikuja 3 B 12` is read-only for Annika and active for Jussi, and Jussi opens its details page
- **THEN** Jussi sees no band and sees *Merkitse maksetuksi*
