# attention Specification

## Purpose
What needs the user's attention across their flats, shown on the flats list as a card on wide screens and as a row that opens a dialog on narrower ones: deposits not returned, unpaid rent, tenancies ending and missing flat details. It is worked out from the stored data each time the list opens, and nothing is stored, sent or dismissed. The email and push reminders are in reminders.
## Requirements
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

### Requirement: The attention card on wide screens
In a window 1200 px or wider, the flats list SHALL show the items in a card *Vaatii huomiota* in the right column, under this month's rent summary when it is shown ("The flats list on wide screens"). When nothing needs attention, the card SHALL NOT be shown.

#### Scenario: The card beside the flats
- **WHEN** Annika has a tenant in `Kuusikuja 3 B 12` whose rent of December 2026 is unpaid on `2027-01-20`, and opens `/` in a window of 1280 × 800 px
- **THEN** *Vaatii huomiota* is on the right of the cards under the rent summary, with a row for `Kuusikuja 3 B 12`

#### Scenario: No card when nothing needs attention
- **WHEN** Annika's flats have charges, treatments and housing company details, and no rent, deposit or ending needs attention
- **THEN** `/` in a window of 1280 × 800 px shows no *Vaatii huomiota*

### Requirement: The attention row on narrow screens
In a window narrower than 1200 px, the flats list SHALL show, under this month's rent summary and above the flat cards, one row with the number of things that need attention, such as "3 asiaa vaatii huomiota". Selecting it SHALL open a dialog *Vaatii huomiota* with the same list as the card ("Grouping what needs attention"), which can be closed without choosing. Selecting an item SHALL close the dialog and open its page. When nothing needs attention, the row SHALL NOT be shown.

#### Scenario: The row on a phone
- **WHEN** Annika has three items and opens `/` in a window of 390 × 844 px
- **THEN** a row "3 asiaa vaatii huomiota" is above the flat cards, and no *Vaatii huomiota* card is shown

#### Scenario: The row opens the list
- **WHEN** Annika selects the row and then the item of `Kuusikuja 3 B 12`'s rent
- **THEN** a dialog *Vaatii huomiota* lists the three items, and selecting the rent item opens its payments page

#### Scenario: No row when nothing needs attention
- **WHEN** nothing needs Annika's attention and she opens `/` in a window of 390 × 844 px
- **THEN** the flats list shows no attention row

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

