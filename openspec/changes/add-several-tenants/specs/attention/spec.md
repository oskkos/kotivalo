## MODIFIED Requirements

### Requirement: A contract not made needs attention
A running tenancy whose contract isn't made ("Marking a tenancy's contract made") SHALL be an item from the day after its start until its last day. Its title SHALL be *Sopimus tekemättä*. The item SHALL show the tenants' first names ("How a tenancy's tenants are named") and the start date, and SHALL open the Tenancy page. It SHALL go once the contract is marked made or corrected to made, when the tenancy is removed, or the day after its last day. A tenancy that hasn't started SHALL NOT be an item: the flats list and the Tenancy page already show its contract not made.

#### Scenario: The day after the start
- **WHEN** `Sara Niemi`'s tenancy of `Koivupolku 7 A 4` starts on `2027-02-01` with its contract not made
- **THEN** the list of `2027-02-01` has no contract item, and the list of `2027-02-02` has one *Sopimus tekemättä* with `Sara` and `1.2.2027` that opens the Tenancy page

#### Scenario: A contract marked made has no item
- **WHEN** Annika marks `Sara Niemi`'s contract made on `2027-02-05`
- **THEN** the list of `2027-02-05` has no contract item for `Koivupolku 7 A 4`

#### Scenario: An ended tenancy has no contract item
- **WHEN** `Sara Niemi`'s fixed-term tenancy from `2027-02-01` to `2027-05-31` never had its contract marked made
- **THEN** the list of `2027-05-31` has a contract item for it, and the list of `2027-06-01` has none

#### Scenario: Contract items are ordered by their start
- **WHEN** on `2027-03-01` `Koivupolku 7 A 4`'s tenancy from `2027-02-01` and `Kuusikuja 3 B 12`'s tenancy from `2027-01-15` both have their contracts not made
- **THEN** the item of `Kuusikuja 3 B 12` is listed before that of `Koivupolku 7 A 4`

### Requirement: A deposit not returned needs attention
A tenancy with a deposit above 0, whose last rent day is today or earlier and whose return isn't recorded, SHALL be an item, as the Tenancy page's card *Vakuus palauttamatta* ("The deposit return reminder"). The item SHALL show the tenants' first names ("How a tenancy's tenants are named") and the return deadline, the last rent day plus 14 days, also once the deadline has passed. It SHALL open the deposit return page of the tenancy, and SHALL go once the return is recorded.

#### Scenario: A deposit after the tenancy ended
- **WHEN** `Mikko Lehtinen`'s tenancy of `Koivupolku 7 A 4` with a deposit of 178000 cents ended on `2026-12-31`, no return is recorded, and today is `2027-01-05`
- **THEN** the list has an item for `Koivupolku 7 A 4` with `Mikko` and the deadline `14.1.2027`, and selecting it opens the tenancy's deposit return page

#### Scenario: A deposit past its deadline stays
- **WHEN** the same return is still not recorded on `2027-01-20`
- **THEN** the item is still listed with the deadline `14.1.2027`

#### Scenario: A recorded return has no item
- **WHEN** the return of `Mikko Lehtinen`'s deposit is recorded on `2027-01-08`
- **THEN** the list of `2027-01-08` has no deposit item for him

### Requirement: A tenancy ending needs attention
A tenancy whose last rent day is from today to 14 days ahead SHALL be an item, when the flat has no tenancy starting after it: a fixed-term tenancy's end date or the last rent day of a tenancy that has been ended. The item SHALL show the tenants' first names ("How a tenancy's tenants are named") and the last rent day, and SHALL open the Tenancy page. It SHALL go when a next tenancy is added or the day after the last rent day.

#### Scenario: Fourteen days before the last rent day
- **WHEN** `Mikko Lehtinen`'s fixed-term tenancy of `Koivupolku 7 A 4` ends on `2027-03-31`, and the flat has no later tenancy
- **THEN** the list of `2027-03-16` has no ending item, and the list of `2027-03-17` has one with `31.3.2027` that opens the Tenancy page

#### Scenario: A next tenant is already added
- **WHEN** the same tenancy ends on `2027-03-31`, and `Sara Niemi`'s tenancy of the flat starts on `2027-04-01`
- **THEN** the list of `2027-03-20` has no ending item for `Koivupolku 7 A 4`

#### Scenario: The day after the last rent day
- **WHEN** the same tenancy without a deposit ended on `2027-03-31`
- **THEN** the list of `2027-04-01` has no ending item for it

### Requirement: Unpaid rent needs attention
A tenancy's month SHALL count as unpaid when its rent status is late or partly paid ("The rent status of a month") on a day after its due date, for the months from January of the previous year to the current month: the years whose tax figures are still open. All the unpaid months of one tenancy SHALL be one item, showing the tenants' first names ("How a tenancy's tenants are named"), the number of months and the sum missing. Its title SHALL cover a partly paid month too: in Finnish that rent is missing, "Vuokraa puuttuu", not that the month's rent is unpaid; in Swedish "Obetald hyra" and in English "Rent outstanding", which mean any rent not yet paid. An item of one month SHALL open that month's payments page; an item of several months SHALL open the flat's rent payments page for the year of the oldest of them. The item SHALL go once every month of it is paid.

#### Scenario: One unpaid month
- **WHEN** `Aino Koski`'s tenancy of `Kuusikuja 3 B 12` has a rent of 89000 cents due on the 5th, nothing is paid for January 2027, and today is `2027-01-06`
- **THEN** the list has an item "Vuokraa puuttuu" for `Kuusikuja 3 B 12` with `Aino`, 1 month and `890,00 €` missing, and selecting it opens the payments page of January 2027

#### Scenario: Nothing on the due date itself
- **WHEN** nothing is paid for January 2027 on `2027-01-05`, the due date
- **THEN** the list has no rent item for January 2027

#### Scenario: Several months are one item
- **WHEN** November and December 2026 and January 2027 of the same tenancy are unpaid on `2027-01-20`, and 50000 cents of October 2026 are paid
- **THEN** the list has one item for `Kuusikuja 3 B 12` with 4 months and `3 060,00 €` missing, and selecting it opens the rent payments page of 2026

#### Scenario: A month before the previous year is not listed
- **WHEN** December 2025 is the tenancy's only unpaid month on `2027-01-20`
- **THEN** the list has no rent item for `Kuusikuja 3 B 12`
