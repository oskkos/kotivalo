# rent-increases Specification

## Purpose
What a lease says about rent increases, stored for a tenancy, and the new rent Kotivalo suggests from it with its formula. The owner decides the amount and saves it.

## Requirements
### Requirement: A tenancy's rent increase terms
A tenancy MAY have rent increase terms, copied by the owner from its lease; without them the tenancy SHALL work as before. The terms SHALL hold:
- the review month, 1 to 12: an increase takes effect on the month's first day
- the first year the terms apply, from 2000 to 2100 (`increase_first_year_invalid`)
- the method, one of:
  - **index**: the cost-of-living index (*elinkustannusindeksi*, 1951:10=100), with the reference month (a month from October 1951 to the current month, `increase_reference_month_invalid`), its point figure (a whole number from 1 to 99 999, `increase_figure_invalid`) and the reference rent (as a rent, `amount_invalid`)
  - **percentage**: an increase a year from 0,01 % to 20 % with at most two decimals, stored in basis points (`increase_percentage_invalid`)
  - **other**: no further values
- The values of the other methods SHALL NOT be stored.

The terms SHALL be facts the owner enters. Kotivalo SHALL NOT write an increase term or judge whether one is valid.

**No Playwright test:** these are rules for stored values; Vitest covers them with the schema and the repository, and the browser tests of "Setting rent increase terms" use them.

#### Scenario: Index terms are stored
- **WHEN** an owner sets for `Aino Koski`'s tenancy the review month 1, the first year 2028 and the index with the reference month `2023-12`, the point figure 2316 and the reference rent 90000 cents
- **THEN** the tenancy's terms are the review month 1, the first year 2028, the method `index`, the reference month `2023-12-01`, the figure 2316 and the reference rent 90000 cents, with no percentage

#### Scenario: Percentage terms keep no index values
- **WHEN** a tenancy's terms are the index with the reference month `2023-12`, and an owner changes them to the percentage `3`
- **THEN** the terms have the method `percentage` and 300 basis points, and no reference month, figure or reference rent

#### Scenario: A percentage over 20 is refused
- **WHEN** an owner sets the percentage `25`
- **THEN** it is refused with the reason `increase_percentage_invalid`, and nothing changes

#### Scenario: A reference month in the future is refused
- **WHEN** today is `2026-12-30`, and an owner sets the reference month `2027-02`
- **THEN** it is refused with the reason `increase_reference_month_invalid`, and nothing changes

#### Scenario: A point figure with decimals is refused
- **WHEN** an owner sets the point figure `2316,5`
- **THEN** it is refused with the reason `increase_figure_invalid`, and nothing changes

#### Scenario: The terms go with the tenancy
- **WHEN** a tenancy with rent increase terms is removed as added by mistake, or its flat is deleted
- **THEN** its terms are deleted with it

### Requirement: The next review date
The next review date of a tenancy with rent increase terms SHALL be the first day of the review month in the first year that is the terms' first year or later, and that is after both today and the start of the tenancy's latest rent period, so that the form *Muuta vuokraa* accepts the date ("Changing a tenancy's rent"). A tenancy whose last day is before that date SHALL have no next review date.

**No Playwright test:** a pure calculation; Vitest covers it, and the browser tests of the card and the suggestion show its result.

#### Scenario: The first review is in the first year
- **WHEN** today is `2026-12-30`, and the terms are the review month 1 and the first year 2028
- **THEN** the next review date is `2028-01-01`

#### Scenario: A review date that has passed moves to the next year
- **WHEN** today is `2027-01-05`, and the terms are the review month 1 and the first year 2027
- **THEN** the next review date is `2028-01-01`

#### Scenario: A rent already changed on the review date
- **WHEN** today is `2026-12-10`, the terms are the review month 1 and the first year 2027, and the tenancy's rent changes on `2027-01-01`
- **THEN** the next review date is `2028-01-01`

#### Scenario: A later rent change is already saved
- **WHEN** today is `2026-12-30`, the terms are the review month 1 and the first year 2027, and the tenancy's rent changes on `2027-03-01`
- **THEN** the next review date is `2028-01-01`

#### Scenario: A tenancy that has not started
- **WHEN** today is `2026-12-30`, the terms are the review month 1 and the first year 2027, and the tenancy and its first rent start on `2027-06-01`
- **THEN** the next review date is `2028-01-01`

#### Scenario: A tenancy that ends before the review has none
- **WHEN** today is `2027-02-01`, the terms are the review month 1 and the first year 2027, and the tenancy's last rent day is `2027-06-30`
- **THEN** the tenancy has no next review date

### Requirement: The rent increase card on the tenancy page
The Tenancy page ("The tenancy page") and the page of another tenancy ("The page of another tenancy") SHALL show a card *Vuokrankorotus* below the rent card, to everyone with access to the flat, on every flat, Plus or not. With terms, the card SHALL show the review month as a date in the year (*vuosittain 1.1.*), the first year when it is after today's year, the method with its values (for the index the series' name with its base, the reference month, the point figure and the reference rent; for a percentage the percentage a year; for other that the terms are not computed), and the next review date when there is one ("The next review date"). Without terms, the card SHALL say that no rent increase terms are stored. Those who may record on the flat ("Granting recording rights to a member") SHALL see *Muokkaa*, or *Lisää korotusehto* without terms; others SHALL see no button.

When the Tenancy page shows a vacant flat, the card SHALL NOT be shown.

#### Scenario: The card with index terms
- **WHEN** today is `2026-12-30`, `Aino Koski`'s tenancy has the terms review month 1, first year 2028, the index with the reference month `2023-12`, the figure 2316 and the reference rent 90000 cents, and Annika opens its Tenancy page
- **THEN** the card *Vuokrankorotus* shows "vuosittain 1.1.", the first year `2028`, *Elinkustannusindeksi (1951:10=100)*, "joulukuu 2023", `2316`, `900,00 €`, the next review `1.1.2028` and *Muokkaa*

#### Scenario: The card with a percentage
- **WHEN** today is `2027-03-01`, a tenancy's terms are the review month 1, the first year 2027 and 300 basis points
- **THEN** the card shows "vuosittain 1.1.", "3 % vuodessa" and the next review `1.1.2028`, and no first year

#### Scenario: The card without terms
- **WHEN** `Aino Koski`'s tenancy has no rent increase terms, and Annika opens its Tenancy page
- **THEN** the card says that no rent increase terms are stored, and shows *Lisää korotusehto*

#### Scenario: A member with recording rights edits the terms
- **WHEN** Jussi, a member of `Kuusikuja 3 B 12` with recording rights, opens `Aino Koski`'s Tenancy page, whose tenancy has terms
- **THEN** the card shows the terms and *Muokkaa*

#### Scenario: A member without recording rights only sees
- **WHEN** Jussi, a member of `Kuusikuja 3 B 12` without recording rights, opens `Aino Koski`'s Tenancy page, whose tenancy has terms
- **THEN** the card shows the terms, and neither *Muokkaa* nor *Lisää korotusehto*

#### Scenario: An ended tenancy shows its terms without a next review
- **WHEN** today is `2027-02-01`, and Annika opens the page of `Pekka Virtanen`'s tenancy, which ended on `2026-12-31` with the terms review month 1 and the percentage 300 basis points
- **THEN** the card shows "vuosittain 1.1." and "3 % vuodessa", and no next review

### Requirement: Setting rent increase terms
Those who may record on a flat SHALL be able to add, edit and remove a tenancy's rent increase terms in the form *Korotusehto*, opened from the card *Vuokrankorotus*. The form SHALL ask for the review month, the first year and the method (*Indeksi*, *Prosentti*, *Muu*), and for the index the reference month, the point figure and the reference rent, or for a percentage the increase a year. For the index:
- The form SHALL prefill the point figure with the figure of the chosen reference month from Statistics Finland ("Cost-of-living index figures") until the owner edits it, and SHALL show the series' name with its base and "Lähde: Tilastokeskus".
- When the figure entered differs from Statistics Finland's for that month, the form SHALL show Statistics Finland's figure beside it, and SHALL store the figure entered.
- When the figures can't be read, the form SHALL say so, and the figure SHALL be typed.
- The form SHALL prefill the reference rent with the rent of the reference month's first day, or the tenancy's first rent when the tenancy starts after it, until the owner edits it.

Adding SHALL default to the review month of the tenancy's start month and the year after the start. Editing SHALL show the stored terms. *Poista korotusehto* SHALL remove the terms after a confirmation, and the tenancy SHALL then have none. The server SHALL refuse a member without recording rights (`sharing_owner_only`) and a tenancy of another flat (`tenancy_not_found`). Each change SHALL be logged at `info` as `rent_increase.terms_added`, `rent_increase.terms_edited` or `rent_increase.terms_removed` with the flat's and the tenancy's ids and no values.

#### Scenario: Adding index terms
- **WHEN** `Aino Koski`'s tenancy started on `2024-01-01` with the rent 90000 cents, and Annika opens *Lisää korotusehto*, chooses *Indeksi* and the reference month December 2023
- **THEN** the form shows the review month January, the first year `2025`, the point figure `2316` with "Lähde: Tilastokeskus" and the reference rent `900,00`, and after saving the card shows the terms

#### Scenario: A lease figure that differs from the statistics
- **WHEN** Annika enters the point figure `2326` for the reference month December 2023
- **THEN** the form shows Statistics Finland's figure `2316` beside it, and saving stores 2326

#### Scenario: The figures can't be read
- **WHEN** Statistics Finland's figures can't be read, and Annika chooses *Indeksi* and the reference month December 2023
- **THEN** the form says the index figures couldn't be read, leaves the point figure empty, and saves the terms with the figure she types

#### Scenario: Removing the terms
- **WHEN** `Aino Koski`'s tenancy has terms, and Annika opens *Muokkaa*, selects *Poista korotusehto* and confirms
- **THEN** the card says that no rent increase terms are stored

#### Scenario: A member without recording rights can't set terms
- **WHEN** Jussi, a member without recording rights, sends rent increase terms for the flat's tenancy to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing changes

#### Scenario: Another flat's tenancy is not found for terms
- **WHEN** an owner sends rent increase terms for a tenancy of another flat to the server
- **THEN** it is refused with the reason `tenancy_not_found`, and nothing changes

#### Scenario: Setting terms is logged
- **WHEN** Annika adds terms to `Aino Koski`'s tenancy, edits them and removes them
- **THEN** `rent_increase.terms_added`, `rent_increase.terms_edited` and `rent_increase.terms_removed` are logged at `info` with the flat's and the tenancy's ids, and without the review month, the figure or the rents

### Requirement: Cost-of-living index figures
Kotivalo SHALL read the monthly point figures of the cost-of-living index (1951:10=100) from Statistics Finland's open data, and SHALL keep them so that a form doesn't wait on Statistics Finland every time:
- A month's figure is published on the 14th of the next month. When the latest figure kept is older than the latest month whose figure should be published by today, Kotivalo SHALL read the figures again when a form needs them, at most once an hour.
- A failure to read them SHALL leave the figures kept as they are, and SHALL be logged at `warn` as `rent_increase.index_fetch_failed`; an answer of an unexpected shape, or one that says the table or the query is not known (400, 404, 410), SHALL be logged at `error` as `rent_increase.index_response_invalid`. Reading and keeping them SHALL be logged at `info` as `rent_increase.index_fetched` with the latest month.
- When the figures were read but keeping them fails, the form SHALL still get the figures read, and the failure SHALL be logged at `error` as `rent_increase.index_save_failed`.
- No personal data SHALL be sent to Statistics Finland.
- Wherever Kotivalo shows a figure it SHALL show the source as "Lähde: Tilastokeskus".

**No Playwright test:** the figures come from an outside service that the browser tests don't call; they use a fixed table of figures, and Vitest covers reading, keeping and the failures.

#### Scenario: Figures kept are used
- **WHEN** today is `2026-12-30`, and the figures kept end with `2026-11`
- **THEN** a form gets the figures kept, and nothing is read from Statistics Finland

#### Scenario: A new month is read once published
- **WHEN** today is `2027-01-14`, the figures kept end with `2026-11`, and Statistics Finland has published `2026-12`
- **THEN** the figures are read again, `2026-12` is kept, and `rent_increase.index_fetched` is logged with `2026-12`

#### Scenario: A late publication is not asked for again within the hour
- **WHEN** today is `2027-01-14`, the figures kept end with `2026-11`, Statistics Finland hasn't yet published `2026-12`, and two forms need the figures within an hour
- **THEN** Statistics Finland is asked once, and both forms get the figures up to `2026-11`

#### Scenario: A failure keeps the figures
- **WHEN** the figures kept end with `2026-11`, and reading new ones fails
- **THEN** the forms get the figures up to `2026-11`, and `rent_increase.index_fetch_failed` is logged at `warn`

#### Scenario: The table is no longer found
- **WHEN** Statistics Finland answers 404
- **THEN** the forms get the figures kept, and `rent_increase.index_response_invalid` is logged at `error`

#### Scenario: An answer of an unexpected shape
- **WHEN** Statistics Finland answers with JSON that has no months
- **THEN** nothing is kept from it, and `rent_increase.index_response_invalid` is logged at `error`

#### Scenario: Figures that can't be kept are still used
- **WHEN** today is `2027-01-14`, the figures kept end with `2026-11`, Statistics Finland has published `2026-12`, and saving the figures read fails
- **THEN** the form gets the figures up to `2026-12`, and `rent_increase.index_save_failed` is logged at `error`

### Requirement: The suggested rent from the index
For a tenancy with index terms, the suggestion SHALL be computed from the latest figure kept (the latest month) and the rent of the tenancy's latest rent period (the current rent), rounded to the cent, halves up:
- **The latest year**: the current rent × the latest figure / the comparison figure. The comparison figure SHALL be the figure of the month a year before the latest month or, when the latest rent period stores the index figure its increase used ("The index figure an increase used") and that month is later, the stored figure.
- **The whole change**: the reference rent × the latest figure / the terms' point figure, the upper limit the lease allows.
- The latest year SHALL NOT be more than the whole change: when it would be, only the whole change SHALL be offered.
- Only an amount above the current rent SHALL be offered. When neither is above it, there SHALL be no suggestion, and the form SHALL say that the index gives no room for an increase.

**No Playwright test:** a pure calculation; Vitest covers it, and the browser tests of "The suggestion in the rent form" show its results.

#### Scenario: The latest year and the whole change
- **WHEN** the terms have the reference month `2023-12` with the figure 2316 and the reference rent 90000 cents, the current rent is 90000 cents, the latest month is `2026-11` with 2409, and `2025-11` has 2333
- **THEN** the latest year is 92932 cents and the whole change 93614 cents

#### Scenario: The previous increase's figure is the comparison
- **WHEN** the terms have the figure 2316 and the reference rent 90000 cents, the latest rent period is 92000 cents from `2026-07-01` with the index month `2026-05` and the figure 2390, and the latest month is `2026-11` with 2409
- **THEN** the latest year is 92731 cents, compared with 2390 and not with `2025-11`

#### Scenario: The latest year is capped by the whole change
- **WHEN** the terms have the figure 2316 and the reference rent 90000 cents, the current rent is 93000 cents, the latest month is `2026-11` with 2409, and `2025-11` has 2333
- **THEN** only the whole change, 93614 cents, is offered

#### Scenario: A fall in the last year offers only the whole change
- **WHEN** the terms have the figure 2316 and the reference rent 90000 cents, the current rent is 90000 cents, the latest month is `2025-11` with 2333, and `2024-11` has 2334
- **THEN** only the whole change, 90661 cents, is offered

#### Scenario: No room for an increase
- **WHEN** the terms have the figure 2316 and the reference rent 90000 cents, the current rent is 95000 cents, and the latest month is `2026-11` with 2409
- **THEN** there is no suggestion, and the form says that the index gives no room for an increase

### Requirement: The suggested rent from a percentage
For a tenancy with percentage terms, the suggestion SHALL be the current rent raised by the percentage, rounded to the cent, halves up.

**No Playwright test:** a pure calculation; Vitest covers it, and "The suggestion in the rent form" shows its result in the browser.

#### Scenario: Three percent
- **WHEN** the terms are 300 basis points, and the current rent is 92000 cents
- **THEN** the suggestion is 94760 cents

### Requirement: The suggestion in the rent form
When a tenancy has index or percentage terms, the form *Muuta vuokraa* ("Changing a tenancy's rent") SHALL show the suggestion above the amount:
- for the index, the options *Viimeisin vuosi* and *Koko muutos* that "The suggested rent from the index" offers, each with its amount, its change in percent and its formula with the months and the figures, the whole change marked as the lease's upper limit; with "Lähde: Tilastokeskus" and the latest month used
- for a percentage, the one amount with its percentage
- *Muu summa*
- a note that the suggestion follows the terms as entered, and that the owner decides the amount

The latest year SHALL be chosen by default when offered, and otherwise the whole change. Choosing an option SHALL fill in its amount, and the date with the next review date ("The next review date") when there is one and the date is empty; *Muu summa* SHALL empty the amount. Editing the amount SHALL choose *Muu summa*. When the index figures can't be read, the form SHALL say so and show no index options. The suggestion SHALL NOT change what the form accepts or refuses.

#### Scenario: The index suggestion fills in the form
- **WHEN** today is `2026-12-30`, `Aino Koski`'s rent is 90000 cents from `2024-01-01`, the terms are review month 1, first year 2027 and the index with `2023-12`, 2316 and 90000 cents, the latest figure is `2026-11` 2409 and `2025-11` 2333, and Annika opens *Muuta* on the rent card
- **THEN** the form shows *Viimeisin vuosi* `929,32 €` (+3,3 %) chosen, *Koko muutos* `936,14 €` (+4 %) as the lease's upper limit, "Lähde: Tilastokeskus", the amount `929,32` and the date `1.1.2027`, and saving makes the rent card show the upcoming change "1.1.2027 alkaen 929,32 €/kk"

#### Scenario: Choosing the whole change
- **WHEN** the form shows the index suggestion, and Annika chooses *Koko muutos*
- **THEN** the amount is `936,14`

#### Scenario: Typing another amount
- **WHEN** the form shows the index suggestion, and Annika changes the amount to `950`
- **THEN** *Muu summa* is chosen, and saving stores 95000 cents

#### Scenario: The percentage suggestion
- **WHEN** a tenancy's rent is 92000 cents, its terms are 300 basis points, and Annika opens *Muuta* on the rent card
- **THEN** the form shows `947,60 €` (+3 %) chosen and the amount `947,60`

#### Scenario: Other terms show no suggestion
- **WHEN** a tenancy's terms have the method *Muu*, and Annika opens *Muuta* on the rent card
- **THEN** the form shows no suggestion, as without terms

#### Scenario: No room for an increase is said
- **WHEN** a tenancy's current rent is above the whole change the index allows, and Annika opens *Muuta*
- **THEN** the form says that the index gives no room for an increase, and shows no amount to choose

### Requirement: The index figure an increase used
When a new rent is saved in the form *Muuta vuokraa* while it shows the index suggestion, the new rent period SHALL store the latest month and figure the suggestion used, whichever option or amount was saved. A rent saved without the index suggestion, a correction of an existing period's start ("Changing a tenancy's rent") and a one-off rent SHALL store none. A correction SHALL keep the figure the period already stores. Undoing the change ("Undoing a tenancy's rent change") SHALL delete the figure with the period.

**No Playwright test:** what is stored is seen only through the next suggestion; Vitest covers it with the server function and the repository.

#### Scenario: A raise from the suggestion stores its figure
- **WHEN** the form shows the index suggestion with the latest month `2026-11` and the figure 2409, and Annika saves `950` from `1.1.2027`
- **THEN** the period from `2027-01-01` is 95000 cents with the index month `2026-11-01` and the figure 2409

#### Scenario: A correction stores no figure
- **WHEN** a tenancy's latest period starts on `2026-03-01`, and Annika sets `900` from `1.3.2026` with the index suggestion shown
- **THEN** the period from `2026-03-01` is 90000 cents and stores no index figure

#### Scenario: A correction keeps the figure already stored
- **WHEN** the latest period from `2027-01-01` stores the index month `2026-11` and the figure 2409, and Annika sets `940` from `1.1.2027`
- **THEN** the period from `2027-01-01` is 94000 cents and still stores `2026-11` and 2409

#### Scenario: Undoing removes the figure
- **WHEN** the latest period from `2027-01-01` stores the figure 2409, and Annika undoes the latest rent change
- **THEN** the previous period is the latest, and the next suggestion compares with the month a year before the latest month

