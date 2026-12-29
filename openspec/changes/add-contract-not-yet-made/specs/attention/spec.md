## MODIFIED Requirements

### Requirement: What needs attention
The flats list SHALL show what needs the user's attention across their flats, worked out from the stored data each time the list opens. Nothing about it is stored, sent or logged. It SHALL cover only the flats the user has access to, hasn't archived ("Archiving a flat") and can record on: owners, and members with recording rights ("Granting recording rights to a member"), of a flat that isn't read-only ("What a read-only flat allows"). It SHALL be shown with or without Kotivalo Plus. Each item SHALL be one of these kinds, in this order:
1. a deposit not returned ("A deposit not returned needs attention"),
2. rent not paid ("Unpaid rent needs attention"),
3. a tenancy ending ("A tenancy ending needs attention"),
4. a contract not made ("A contract not made needs attention"),
5. a flat without charges, financing charges without a treatment, or missing housing company details ("Missing flat details need attention").

Within a kind, items SHALL be ordered by their date (the deadline, the oldest due date, the last rent day, the start) and then by street address; the kinds of step 5 by street address. Each item SHALL name the flat by its street address and SHALL open the page where its matter is handled. An item SHALL go away only when its matter is done or its day has passed: it SHALL NOT be dismissed. A vacant flat SHALL NOT be an item of its own.

#### Scenario: A free user sees what needs attention
- **WHEN** Annika has no Plus, owns `Kuusikuja 3 B 12` alone, and its rent of December 2026, due `2026-12-05`, is unpaid on `2027-01-20`
- **THEN** the flats list of `2027-01-20` lists rent not paid for `Kuusikuja 3 B 12`

#### Scenario: A member with recording rights sees the flat's items
- **WHEN** Annika owns `Kuusikuja 3 B 12`, Liisa is its member with recording rights, and its rent of December 2026 is unpaid on `2027-01-20`
- **THEN** Liisa's flats list lists rent not paid for `Kuusikuja 3 B 12`

#### Scenario: A member without recording rights sees none
- **WHEN** Jussi is a member of `Kuusikuja 3 B 12` without recording rights, and its rent of December 2026 is unpaid on `2027-01-20`
- **THEN** Jussi's flats list lists nothing for `Kuusikuja 3 B 12`

#### Scenario: A read-only flat has no items
- **WHEN** Annika has no Plus, owns `Kuusikuja 3 B 12` and `Koivupolku 7 A 4`, `Koivupolku 7 A 4` is read-only over the free tier's limit, and both have December 2026 unpaid on `2027-01-20`
- **THEN** her flats list lists rent not paid for `Kuusikuja 3 B 12` only

#### Scenario: An archived flat has no items
- **WHEN** Annika has archived `Koivupolku 7 A 4`, and its rent of December 2026 is unpaid on `2027-01-20`
- **THEN** her flats list lists nothing for `Koivupolku 7 A 4`

#### Scenario: A vacant flat is not an item
- **WHEN** `Rantatie 15 C 21` has charges and its housing company details, and has no tenancy
- **THEN** the flats list lists nothing for `Rantatie 15 C 21`

#### Scenario: The most urgent kind comes first
- **WHEN** on `2027-01-20` `Kuusikuja 3 B 12` has December 2026 unpaid, and `Mikko Lehtinen`'s tenancy of `Koivupolku 7 A 4` ended on `2026-12-31` with a deposit of 178000 cents and no return
- **THEN** the deposit of `Koivupolku 7 A 4` is listed before the rent of `Kuusikuja 3 B 12`

## ADDED Requirements

### Requirement: A contract not made needs attention
A running tenancy whose contract isn't made ("Marking a tenancy's contract made") SHALL be an item from the day after its start until its last day. Its title SHALL be *Sopimus tekemättä*. The item SHALL show the tenant and the start date, and SHALL open the Tenancy page. It SHALL go once the contract is marked made or corrected to made, when the tenancy is removed, or the day after its last day. A tenancy that hasn't started SHALL NOT be an item: the flats list and the Tenancy page already show its contract not made.

#### Scenario: The day after the start
- **WHEN** `Sara Niemi`'s tenancy of `Koivupolku 7 A 4` starts on `2027-02-01` with its contract not made
- **THEN** the list of `2027-02-01` has no contract item, and the list of `2027-02-02` has one *Sopimus tekemättä* with `Sara Niemi` and `1.2.2027` that opens the Tenancy page

#### Scenario: A contract marked made has no item
- **WHEN** Annika marks `Sara Niemi`'s contract made on `2027-02-05`
- **THEN** the list of `2027-02-05` has no contract item for `Koivupolku 7 A 4`

#### Scenario: An ended tenancy has no contract item
- **WHEN** `Sara Niemi`'s fixed-term tenancy from `2027-02-01` to `2027-05-31` never had its contract marked made
- **THEN** the list of `2027-05-31` has a contract item for it, and the list of `2027-06-01` has none

#### Scenario: Contract items are ordered by their start
- **WHEN** on `2027-03-01` `Koivupolku 7 A 4`'s tenancy from `2027-02-01` and `Kuusikuja 3 B 12`'s tenancy from `2027-01-15` both have their contracts not made
- **THEN** the item of `Kuusikuja 3 B 12` is listed before that of `Koivupolku 7 A 4`
