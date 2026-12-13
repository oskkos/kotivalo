## MODIFIED Requirements

### Requirement: New entry from the bottom bar
The new entry form opened from the bottom bar (`/transactions/new`) SHALL ask for the flat, among the flats the user hasn't archived ("Archiving a flat") and can record on: the flats they own and can record on ("What a read-only flat allows"), and the flats they are a member of with recording rights that are open for recording ("Recording on a flat shared with a member"). With one such flat it SHALL be chosen already; with several, the flat last used for an entry on this device, or else the first by street address. Flats the user is a member of without recording rights SHALL NOT be listed, nor flats that are read-only for them.

A user who has no such flat SHALL see an explanation instead of the form:
- with no flats at all: an "Add flat" action
- with only shared flats: that entries are added by the owners and by members an owner has given recording rights; but when they have recording rights on a flat that is read-only for its owners ("Recording on a flat shared with a member"), that the flat is read-only for its owners on the free tier
- when every flat they own is archived: that their flats are archived and can be restored to the list from the flats list's archived flats, with a link to the flats list
- when every flat they own and haven't archived is read-only: that the free tier records on one flat, with a link to the flats list, where they choose the active flat when the choice is open ("Choosing the active flat")

#### Scenario: The only owned flat is chosen already
- **WHEN** Annika owns only `Koivupolku 7 A 4` and opens New entry from the bottom bar
- **THEN** the form shows `Koivupolku 7 A 4` as the flat

#### Scenario: Choosing among owned flats
- **WHEN** Annika has Plus, owns `Koivupolku 7 A 4` and `Kuusikuja 3 B 12` and is a member of `Hallilantie 12 B 8` without recording rights, and she opens the flat choice in the form
- **THEN** it lists `Koivupolku 7 A 4` and `Kuusikuja 3 B 12` and not `Hallilantie 12 B 8`

#### Scenario: A member's flat with recording rights is offered
- **WHEN** Jussi owns no flat and is a member of `Kuusikuja 3 B 12` with recording rights, which Annika's Plus covers, and he opens New entry from the bottom bar
- **THEN** the form shows `Kuusikuja 3 B 12` as the flat

#### Scenario: A user without flats is asked to add one
- **WHEN** a user with no flats opens New entry from the bottom bar and selects "Add flat"
- **THEN** the new flat form opens

#### Scenario: A member of shared flats only can't add entries
- **WHEN** Jussi is only a member of `Kuusikuja 3 B 12`, without recording rights, and opens New entry from the bottom bar
- **THEN** the page says that entries are added by the flat's owners and by members with recording rights, and shows no form

#### Scenario: A member whose flat is read-only for its owners is told why
- **WHEN** Jussi owns no flat and is a member of `Kuusikuja 3 B 12` with recording rights, the flat is read-only for Annika, its only owner, and he opens New entry from the bottom bar
- **THEN** the page says that the flat is read-only for its owners on the free tier, and shows no form

#### Scenario: An archived flat is not offered
- **WHEN** Annika has Plus, owns `Koivupolku 7 A 4` and `Kuusikuja 3 B 12`, has archived `Koivupolku 7 A 4`, and opens New entry from the bottom bar
- **THEN** the form shows `Kuusikuja 3 B 12` as the flat, with no choice of `Koivupolku 7 A 4`

#### Scenario: A read-only flat is not offered
- **WHEN** Annika, without Plus, has chosen `Kuusikuja 3 B 12`, `Koivupolku 7 A 4` is read-only for her, and she opens New entry from the bottom bar
- **THEN** the form shows `Kuusikuja 3 B 12` as the flat, with no choice of `Koivupolku 7 A 4`

#### Scenario: Every owned flat is read-only
- **WHEN** Annika, without Plus, has to choose the active flat and opens New entry from the bottom bar
- **THEN** the page says that the free tier records on one flat, links to the flats list, and shows no form
