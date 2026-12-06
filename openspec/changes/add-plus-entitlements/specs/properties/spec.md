## MODIFIED Requirements

### Requirement: Archiving a flat
Everyone with access to a flat, owners and members alike, SHALL be able to archive it for themselves with *Arkistoi asunto* in the details page's menu ("The flat details page"), after a confirmation. The confirmation SHALL name the flat and say:
- its data is kept
- other people's lists don't change
- it can be restored

Archiving SHALL hide the flat only for that user: from their flats list ("Listing flats"), this month's rent summary ("The rent summary on the flats list") and the new entry form's flat choice ("New entry from the bottom bar"). It SHALL NOT change the flat, its data, anyone's access or role, or what other users see. The archived flat SHALL stay readable when opened. Without Plus, the user SHALL NOT be able to record on it unless Plus covers it ("What a read-only flat allows"). An archived flat SHALL NOT count toward the free tier's limit ("The free tier's flat limit"), and SHALL still count toward the user's flats ("Limiting the number of flats"). After archiving, the user SHALL land on `/` with a notice naming the flat.

#### Scenario: Archiving hides the flat from the user's list
- **WHEN** Annika selects *Arkistoi asunto* on the details page of `Koivupolku 7 A 4` and confirms
- **THEN** she lands on `/` with the notice "Koivupolku 7 A 4 arkistoitu", and the flats list doesn't show `Koivupolku 7 A 4` among the flats

#### Scenario: Cancelling keeps the flat on the list
- **WHEN** Annika selects *Arkistoi asunto* and then Cancel in the confirmation
- **THEN** the details page stays open and the flat is not archived

#### Scenario: Archiving doesn't change a co-owner's list
- **WHEN** Annika and Jussi own `Kuusikuja 3 B 12` with 50 % each, and Annika archives it
- **THEN** Jussi's flats list still shows `Kuusikuja 3 B 12` with its rent in the summary, and his role and share are unchanged

#### Scenario: A member can archive
- **WHEN** Jussi, a member of `Kuusikuja 3 B 12`, archives it
- **THEN** his flats list no longer shows it among the flats, and he can still open its details page

#### Scenario: An archived flat's own new entry form keeps the flat
- **WHEN** Annika has Plus, owns `Koivupolku 7 A 4` and `Kuusikuja 3 B 12`, has archived `Kuusikuja 3 B 12`, and opens New entry on its Entries page
- **THEN** the form is for `Kuusikuja 3 B 12` and doesn't ask for the flat

#### Scenario: An archived flat still counts towards the limit
- **WHEN** a user with Plus has access to 100 flats, 5 of them archived, and adds another
- **THEN** it is refused with the reason `property_limit_reached`

#### Scenario: Another user can't archive a flat
- **WHEN** a user without access sends archiving `Kuusikuja 3 B 12` to the server
- **THEN** it is refused as not found, and nothing changes

### Requirement: Restoring an archived flat
A user SHALL be able to restore a flat they have archived with *Palauta listalle* in the band of its details page or in its menu, without a confirmation. The flat SHALL then be back on their flats list, in this month's rent summary and in the new entry form's flat choice, and the band SHALL disappear. A restored flat that counts toward the free tier's limit SHALL be kept active ("Flats over the free tier's limit").

Restoring SHALL be refused with the reason `free_flat_limit`, shown as an alert on the details page, when all of these hold:
- the user has no Plus
- the user owns the flat with a share above 0 %
- no Plus covers the flat
- the user already has as many counted flats as the free tier's limit

The flat SHALL then stay archived.

#### Scenario: Restoring brings the flat back to the list
- **WHEN** Annika has archived `Rantatie 12 C 30`, opens its details page and selects *Palauta listalle* in the band
- **THEN** the band disappears, and `/` lists `Rantatie 12 C 30` among the flats with no archived section

#### Scenario: Restoring from the menu
- **WHEN** Annika has archived `Rantatie 12 C 30` and selects *Palauta listalle* in its menu
- **THEN** the band disappears and the menu shows *Arkistoi asunto* again

#### Scenario: Restoring over the free tier's limit is refused
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4` and has archived `Rantatie 12 C 30`, which she owns alone, and selects *Palauta listalle* in its band
- **THEN** an alert explains the free tier's limit, and `Rantatie 12 C 30` stays archived

#### Scenario: A member restores over the limit
- **WHEN** Annika, without Plus, owns `Koivupolku 7 A 4` and has archived `Hallilantie 12 B 8`, of which she is a member, and restores it
- **THEN** `Hallilantie 12 B 8` is back on her list
