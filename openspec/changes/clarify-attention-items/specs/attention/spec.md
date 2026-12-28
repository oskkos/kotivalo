## MODIFIED Requirements

### Requirement: Unpaid rent needs attention
A tenancy's month SHALL count as unpaid when its rent status is late or partly paid ("The rent status of a month") on a day after its due date, for the months from January of the previous year to the current month: the years whose tax figures are still open. All the unpaid months of one tenancy SHALL be one item, showing the tenant, the number of months and the sum missing. Its title SHALL cover a partly paid month too: in Finnish that rent is missing, "Vuokraa puuttuu", not that the month's rent is unpaid; in Swedish "Obetald hyra" and in English "Rent outstanding", which mean any rent not yet paid. An item of one month SHALL open that month's payments page; an item of several months SHALL open the flat's rent payments page for the year of the oldest of them. The item SHALL go once every month of it is paid.

#### Scenario: One unpaid month
- **WHEN** `Aino Koski`'s tenancy of `Kuusikuja 3 B 12` has a rent of 89000 cents due on the 5th, nothing is paid for January 2027, and today is `2027-01-06`
- **THEN** the list has an item "Vuokraa puuttuu" for `Kuusikuja 3 B 12` with `Aino Koski`, 1 month and `890,00 €` missing, and selecting it opens the payments page of January 2027

#### Scenario: Nothing on the due date itself
- **WHEN** nothing is paid for January 2027 on `2027-01-05`, the due date
- **THEN** the list has no rent item for January 2027

#### Scenario: Several months are one item
- **WHEN** November and December 2026 and January 2027 of the same tenancy are unpaid on `2027-01-20`, and 50000 cents of October 2026 are paid
- **THEN** the list has one item for `Kuusikuja 3 B 12` with 4 months and `3 060,00 €` missing, and selecting it opens the rent payments page of 2026

#### Scenario: A month before the previous year is not listed
- **WHEN** December 2025 is the tenancy's only unpaid month on `2027-01-20`
- **THEN** the list has no rent item for `Kuusikuja 3 B 12`

### Requirement: Missing flat details need attention
A flat SHALL be an item for each of these, which the form 7H figures need ("Checks in the year summary"):
- **No charges:** the flat has never had a charge ("A prompt to add a flat's charges"). Its title SHALL say that no charges have been added, "Vastikkeita ei ole lisätty". The item SHALL open the charge amounts page.
- **Treatment not set:** a month from January of the previous year to the current month has a financing charge above 0 and no treatment. A month before the flat's first ownership month SHALL NOT count, because it can't be given a treatment. The item SHALL name those months, with runs of consecutive months written as one ("Tammikuu–kesäkuu 2026"), and SHALL open the treatment page with the first of them as the start date ("The financing charge treatment").
- **Housing company details missing:** any of the housing company's name, Business ID or apartment number is empty. The item SHALL name what is missing and open the flat's edit form.

Each SHALL go once the detail is stored.

#### Scenario: A new flat without charges
- **WHEN** Annika adds `Kuusikuja 3 B 12` with its housing company details and no charges
- **THEN** the list has an item "Vastikkeita ei ole lisätty" for it, and selecting it opens its charge amounts page

#### Scenario: Charges added
- **WHEN** Annika then adds a maintenance charge of 25000 cents from `2027-01-01`
- **THEN** the list has no charges item for `Kuusikuja 3 B 12`

#### Scenario: A financing charge without a treatment
- **WHEN** `Kuusikuja 3 B 12` has a financing charge of 12000 cents from `2026-07-01` and no treatment, and today is `2027-01-20`
- **THEN** the list has an item for it that the treatment is not set for "Heinäkuu 2026–tammikuu 2027", and selecting it opens its treatment page with the start date `1.7.2026`

#### Scenario: A treatment set later than the financing charge
- **WHEN** `Kuusikuja 3 B 12` has a financing charge of 12000 cents from `2026-01-01`, the treatment is capitalised from `2026-07-01`, and today is `2027-01-20`
- **THEN** the list has an item for it that the treatment is not set for "Tammikuu–kesäkuu 2026", and selecting it opens its treatment page with the start date `1.1.2026`

#### Scenario: Months before the ownership don't count
- **WHEN** `Kuusikuja 3 B 12` has a financing charge of 12000 cents from `2026-01-01` and no treatment, its first ownership period starts on `2026-04-15`, and today is `2027-01-20`
- **THEN** the list has an item for it that the treatment is not set for "Huhtikuu 2026–tammikuu 2027", and selecting it opens its treatment page with the start date `1.4.2026`

#### Scenario: The treatment set for the earlier months
- **WHEN** Annika then sets the treatment to capitalised from `1.1.2026`
- **THEN** the list has no treatment item for `Kuusikuja 3 B 12`

#### Scenario: The Business ID is missing
- **WHEN** `Kuusikuja 3 B 12` has the housing company's name and apartment number but no Business ID
- **THEN** the list has an item for it that names the Business ID, and selecting it opens the flat's edit form

### Requirement: Grouping what needs attention
When there are at most five items, each SHALL be its own row. When there are more, the items of a kind found on more than one flat SHALL be one row naming the kind and the number of flats, and the other items SHALL stay rows of their own, in the order of "What needs attention". Selecting a row of a kind SHALL show its flats' items under it in the same list, each opening its page, and selecting it again SHALL hide them. The number of things that need attention SHALL always count the items, not the rows.

#### Scenario: Five items are listed one by one
- **WHEN** Annika's five flats each have one item: three without charges and two with rent not paid
- **THEN** the list has five rows, the two rent rows first

#### Scenario: More items are grouped by kind
- **WHEN** Annika's flats have six items: four flats without charges, one rent not paid and one deposit not returned
- **THEN** the list has three rows: the deposit, the rent, and "Vastikkeita ei ole lisätty · 4 asuntoa"

#### Scenario: A group opens in place
- **WHEN** Annika selects "Vastikkeita ei ole lisätty · 4 asuntoa"
- **THEN** the four flats are shown under it by street address, and selecting one opens its charge amounts page
