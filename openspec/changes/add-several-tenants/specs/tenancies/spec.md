## ADDED Requirements

### Requirement: The tenants of a tenancy
A tenancy SHALL have from one to six tenants, in the order they were added. Each SHALL have a first name, and optionally a last name, a phone number and an email address. The tenants SHALL be the same for the whole tenancy: a tenant has no dates of their own. The number of occupants SHALL stay separate, as it also counts people who are not tenants. Two tenants of a tenancy MAY have the same name.

The new tenant form ("Adding a tenant") and the correction form ("Correcting a tenancy") SHALL show the fields *Etunimi*, *Sukunimi*, *Puhelin* and *Sähköposti* for each tenant. Below the last one, *Lisää toinen vuokralainen* SHALL add the fields of a second tenant, and from the third on the button SHALL read *Lisää vielä yksi vuokralainen*. With six tenants the button SHALL NOT be shown. While there is more than one tenant, each SHALL have a button that removes them from the form; the only tenant SHALL NOT have one. When the first tenant is removed, the next one SHALL become the first. While the correction form has more than one tenant, it SHALL say that a tenant is removed only when added by mistake, and that one who has moved out stays on the list, because removing them also takes their name from the earlier months.

The tenants SHALL be stored together with the tenancy's other details or not at all. A tenancy sent with no tenant SHALL be refused with the reason `tenant_name_required`, and one with more than six with `tenants_too_many`.

#### Scenario: Adding a couple as tenants
- **WHEN** Annika opens the new tenant form of `Kuusikuja 3 B 12`, enters `Aino` `Koski` with the phone `040 123 4567`, selects *Lisää toinen vuokralainen*, enters `Mikko` `Lehtinen` with the email `mikko@example.com`, and saves
- **THEN** the Tenancy page shows `Aino Koski` with a call link and `Mikko Lehtinen` with an email link, in that order

#### Scenario: Adding a second tenant to an existing tenancy
- **WHEN** `Aino Koski` is the only tenant of a tenancy, and Annika opens *Muokkaa*, adds `Mikko` `Lehtinen` and saves
- **THEN** the Tenancy page shows both, `Aino Koski` first

#### Scenario: Removing a tenant added by mistake
- **WHEN** a tenancy has the tenants `Aino Koski` and `Mikko Lehtinen`, and Annika removes `Aino Koski` in the correction form and saves
- **THEN** the form said that a tenant who has moved out stays on the list, and the Tenancy page shows only `Mikko Lehtinen`

#### Scenario: The only tenant can't be removed
- **WHEN** Annika opens the correction form of a tenancy with one tenant
- **THEN** the form has no button to remove the tenant, and doesn't mention removing one

#### Scenario: At most six tenants
- **WHEN** an owner has entered six tenants in the new tenant form
- **THEN** the form has no button to add another, and a tenancy with seven tenants sent to the server is refused with the reason `tenants_too_many`

#### Scenario: A tenancy without a tenant is refused
- **WHEN** an owner sends a tenancy with no tenants to the server
- **THEN** it is refused with the reason `tenant_name_required`, and nothing is stored

#### Scenario: A refused correction keeps the tenants
- **WHEN** an owner corrects a tenancy of `Aino Koski` by adding `Mikko Lehtinen` and moving the start so that it overlaps the previous tenancy
- **THEN** it is refused with the reason `tenancy_overlaps`, and the tenancy's only tenant is still `Aino Koski`

### Requirement: How a tenancy's tenants are named
Where a page, an email, a document or a requirement names a tenancy's tenant, it SHALL name all of its tenants in their order, joined as a list in the language of the page's reader, of the email's recipient or of the document: `Aino ja Mikko` in Finnish, `Aino och Mikko` in Swedish and `Aino and Mikko` in English. A tenant's full name SHALL be their first name and their last name, or the first name alone when there is no last name.

These SHALL name the tenants by their first names only:
- the cards of the flats list ("Listing flats") and the tenancy card on the flat details page ("The flat details page")
- the attention items ("What needs attention")
- the rent payments page, the month's payments page, and the dialogs opened from them, and the dialog opened from the flat details page to record a payment
- the income and costs page ("The income and costs page")
- the change history ("How a change reads")
- the reminder emails ("The daily reminder email")

Everywhere else the full names SHALL be shown: on the Tenancy page and the page of another tenancy, in the forms and dialogs of a tenancy, for the deposit return, in the rent invoice, on the documents, in the year summary and its PDF, and in the data export.

First names SHALL NOT be used where they don't tell the tenants apart:
- when two tenants of a tenancy have the same first name, that tenancy SHALL be named by full names everywhere
- when two tenancies shown on a flat's rent payments page, in the confirmation of marking a year as paid or on the income and costs page would read the same by first names, both SHALL be named by full names there; the month's payments page, also when it is shown beside the rent payments page, and the dialog opened from it to record a payment SHALL name the tenancy as the rent payments page of the month's year does

#### Scenario: A couple on the flats list
- **WHEN** `Kuusikuja 3 B 12` is let to `Aino Koski` and `Mikko Lehtinen`, and Annika, whose language is Finnish, opens `/`
- **THEN** its card shows `Aino ja Mikko`

#### Scenario: Full names in the list of other tenancies
- **WHEN** the ended tenancy of `Aino Koski` and `Mikko Lehtinen` is listed under the other tenancies on the Tenancy page
- **THEN** its row shows `Aino Koski ja Mikko Lehtinen`

#### Scenario: Two tenants with the same first name
- **WHEN** a flat is let to `Matti Koski` and `Matti Laine`
- **THEN** its card on the flats list shows `Matti Koski ja Matti Laine`

#### Scenario: Consecutive tenants with the same first name
- **WHEN** `Aino Koski`'s tenancy ended on `2026-02-14`, `Aino Virtanen`'s started on `2026-02-15`, and Annika opens the rent payments page of 2026
- **THEN** February is listed once with `Aino Koski` and once with `Aino Virtanen`

#### Scenario: A reminder names the tenants in the recipient's language
- **WHEN** Annika's language is `sv`, and the rent of the tenancy of `Aino Koski` and `Mikko Lehtinen` is late
- **THEN** her reminder email names `Aino och Mikko`, and neither last name

#### Scenario: A tenant without a last name
- **WHEN** a tenancy's only tenant has the first name `Aino` and no last name
- **THEN** the Tenancy page and the flats list both show `Aino`

### Requirement: Existing tenancies get their tenant
When this change is deployed, every existing tenancy SHALL get one tenant from its stored name, phone number and email address. The name SHALL be divided at its first space: the part before it is the first name and the rest the last name; a name without a space is a first name. The full name SHALL thus read as before. A name that holds two people SHALL NOT be divided into two tenants: the owner corrects it ("Correcting a tenancy"). A tenancy stored by the previous version after the migration SHALL be read in the same way.

**No Playwright test:** a one-time database migration and reading data of the previous version; Workers tests apply them to data stored in the previous schema.

#### Scenario: An existing tenancy's name is divided
- **WHEN** before the migration a tenancy has the name `Aino Maria Koski`, the phone `040 123 4567` and no email
- **THEN** after it the tenancy has one tenant with the first name `Aino`, the last name `Maria Koski`, the phone `040 123 4567` and no email

#### Scenario: An existing name without a space
- **WHEN** before the migration a tenancy has the name `Aino`
- **THEN** after it the tenancy has one tenant with the first name `Aino` and no last name

#### Scenario: Two people in one name stay one tenant
- **WHEN** before the migration a tenancy has the name `Aino ja Mikko Koski`
- **THEN** after it the tenancy has one tenant, and the Tenancy page shows `Aino ja Mikko Koski`

#### Scenario: A tenancy stored by the previous version
- **WHEN** the previous version stores a tenancy of `Sara Niemi` after the migration has run
- **THEN** it reads as one tenant with the first name `Sara` and the last name `Niemi`

## MODIFIED Requirements

### Requirement: Adding a tenant
An owner of a flat SHALL be able to add a tenant to it from the Tenancy page: its tenant or tenants ("The tenants of a tenancy"), the contract type (open-ended or fixed-term), whether the contract is made, the start date, the end date for a fixed-term contract, the monthly rent and the due day. The form SHALL ask *Onko sopimus tehty?* with the choices *Ei vielä* and *On tehty*. *Ei vielä* SHALL ask for no date, and the tenancy SHALL be stored with its contract not made ("Marking a tenancy's contract made"). *On tehty* SHALL ask for *Sopimus tehty*, the date the contract was made, which SHALL default to the start date. Until the owner chooses, the choice SHALL be *Ei vielä* while the start entered is after today and *On tehty* otherwise, also before a start is entered. Changing *Sopimus tehty* or choosing a file for the lease SHALL count as choosing *On tehty*. When the start is before today, the owner SHALL be able to record the tenancy's ending in the same form: who gave notice, the notice date and the last rent day, under the rules of "Ending a tenancy" and "Ending a fixed-term tenancy early", with the same reasons. The tenancy SHALL record the user who added it. The owner SHALL be able to attach the signed lease in the same form ("Attaching the lease on the new tenant form"). After saving, the owner SHALL land on the Tenancy page, which shows the new tenancy. A member SHALL NOT be able to add a tenant.

#### Scenario: Adding an open-ended tenancy
- **WHEN** today is `2026-11-22`, and Annika, owner of `Kuusikuja 3 B 12` since `2025-03-01` with no tenancy, adds `Aino Koski`, open-ended, contract made `12.2.2025`, starting `1.3.2025`, rent `890`, due day `5`
- **THEN** the Tenancy page shows `Aino Koski`, "Voimassa", "Toistaiseksi voimassa", contract made `12.2.2025`, start `1.3.2025`, rent `890,00 €/kk` and due day "kuun 5. päivä"

#### Scenario: Adding a fixed-term tenancy
- **WHEN** Annika adds `Mikko Lehtinen`, fixed-term from `1.1.2027` to `31.12.2027`, to a vacant flat
- **THEN** the Tenancy page shows `Mikko Lehtinen` with "Alkaa 1.1.2027" and the term `1.1.2027–31.12.2027`

#### Scenario: Contract made defaults to the start date
- **WHEN** today is `2026-12-29`, and an owner enters the start date `1.12.2026` in the new tenant form and leaves the choice and *Sopimus tehty* untouched
- **THEN** the choice is *On tehty*, and *Sopimus tehty* shows `1.12.2026`

#### Scenario: A coming tenancy defaults to a contract not made
- **WHEN** today is `2026-12-29`, and an owner enters the start date `1.2.2027` in the new tenant form and leaves the choice untouched
- **THEN** the choice is *Ei vielä*, and the form shows no *Sopimus tehty*

#### Scenario: Today's start defaults to a contract made
- **WHEN** today is `2026-12-29`, and an owner enters the start date `29.12.2026` and leaves the choice untouched
- **THEN** the choice is *On tehty*, and *Sopimus tehty* shows `29.12.2026`

#### Scenario: The owner's choice stays when the start changes
- **WHEN** today is `2026-12-29`, and an owner chooses *On tehty*, enters `20.12.2026` as *Sopimus tehty* and then the start date `1.2.2027`
- **THEN** the choice is still *On tehty*, and *Sopimus tehty* shows `20.12.2026`

#### Scenario: A typed contract date or a lease keeps the contract made
- **WHEN** today is `2026-11-22`, and an owner enters the start date `1.11.2026`, changes *Sopimus tehty* to `20.10.2026` or chooses a file for the lease without touching the choice, and then changes the start to `1.2.2027`
- **THEN** the choice is still *On tehty*, and the date or the file is still in the form

#### Scenario: Adding a tenant before the contract is made
- **WHEN** today is `2026-12-29`, `Koivupolku 7 A 4` has no tenancy, and Annika adds `Sara Niemi`, open-ended from `1.2.2027`, with *Ei vielä*, rent `780` and due day `1`
- **THEN** the Tenancy page shows `Sara Niemi` with "Alkaa 1.2.2027" and *Sopimus tekemättä*, and *Sopimus tehty* reads *Ei vielä*

#### Scenario: Adding an earlier tenancy with its ending
- **WHEN** today is `2026-11-22`, the flat's tenancy of `Aino Koski` runs open-ended from `2025-03-01`, and Annika adds `Pekka Virtanen`, open-ended from `1.6.2023`, with the tenant's notice on `20.1.2025` and the last rent day `28.2.2025`
- **THEN** the tenancy is stored with the last rent day `2025-02-28`, and the Tenancy page lists `Pekka Virtanen` as ended under the other tenancies

#### Scenario: The ending of an earlier tenancy follows the notice rules
- **WHEN** today is `2026-11-22`, and an owner adds an open-ended tenancy from `1.6.2023` with the landlord's notice on `10.1.2025`, the contract made on `15.5.2023` and the last rent day `28.2.2025`
- **THEN** it is refused with the reason `tenancy_end_before_notice_period`, because the earliest last rent day is `2025-07-31`, and nothing is stored

#### Scenario: The ending can't be recorded for a tenancy that hasn't started
- **WHEN** today is `2026-11-22`, and an owner sends a new tenancy starting `2027-01-01` with an agreed ending on `20.11.2026` and the last rent day `31.12.2026` to the server
- **THEN** it is refused with the reason `tenancy_notice_before_start`, and nothing is stored

#### Scenario: A member can't add a tenant
- **WHEN** Jussi, a member of the flat, sends a new tenancy to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing is stored

### Requirement: Tenancy dates and details
A tenancy SHALL start and end on any day. The tenancies of a flat SHALL NOT overlap (`tenancy_overlaps`); a tenancy without an end runs indefinitely, so no tenancy can be added after it. An earlier tenancy MAY be added afterwards, before the others, to record the history: a fixed-term one with its term, and an open-ended one with its ending (see "Adding a tenant"), whose last rent day is then its end for the overlap. A tenancy SHALL NOT start before the start of the flat's first ownership period (`tenancy_start_before_ownership`). *Contract made* SHALL NOT be in the future (`tenancy_contract_made_in_future`). A contract not made SHALL have no date, and SHALL NOT limit the start: a tenancy MAY start on any day before or after today with its contract not made. A fixed-term tenancy SHALL have an end date after its start (`tenancy_end_before_start`); an open-ended one SHALL have none until it is ended. Each tenant's first name SHALL NOT be empty (`tenant_name_required`), and their full name SHALL be at most 100 characters (`tenant_name_too_long`); the phone number SHALL be at most 30 characters (`tenant_phone_too_long`); the email address, when given, SHALL be valid (`email_invalid`). The due day SHALL be a whole number from 1 to 31 (`tenancy_due_day_invalid`), and in a month with fewer days it SHALL be the month's last day.

**No Playwright test:** these are server-side rules and pure date calculations; Vitest covers them, and "Adding a tenant" and "Ending a tenancy" show reasons in the browser.

#### Scenario: A tenancy overlapping the previous one is refused
- **WHEN** the flat's previous tenancy ends on `2026-12-31`, and an owner adds a tenancy starting `2026-12-15`
- **THEN** it is refused with the reason `tenancy_overlaps`, and nothing is stored

#### Scenario: A new tenant can be added during the notice period
- **WHEN** the flat's tenancy has notice given with the last rent day `2026-12-31`, and an owner adds a tenancy starting `2027-01-01`
- **THEN** the new tenancy is stored, and the previous one still ends on `2026-12-31`

#### Scenario: A tenancy can't be added while one runs without an end
- **WHEN** the flat has an open-ended tenancy that hasn't been ended, and an owner adds a tenancy starting `2030-01-01`
- **THEN** it is refused with the reason `tenancy_overlaps`, and nothing is stored

#### Scenario: An earlier tenancy can be added afterwards
- **WHEN** the flat's only tenancy starts on `2025-03-01`, and an owner adds a fixed-term tenancy from `1.6.2023` to `28.2.2025`
- **THEN** it is stored and listed under the other tenancies

#### Scenario: An earlier open-ended tenancy without its ending is refused
- **WHEN** the flat's only tenancy starts on `2025-03-01`, and an owner adds an open-ended tenancy from `1.6.2023` without an ending
- **THEN** it is refused with the reason `tenancy_overlaps`, and nothing is stored

#### Scenario: A tenancy before the ownership is refused
- **WHEN** the flat's first ownership period starts on `2025-03-01`, and an owner adds a tenancy starting `2025-02-15`
- **THEN** it is refused with the reason `tenancy_start_before_ownership`

#### Scenario: Contract made in the future is refused
- **WHEN** today is `2026-11-22`, and an owner adds a tenancy with the contract made `30.11.2026`
- **THEN** it is refused with the reason `tenancy_contract_made_in_future`

#### Scenario: A contract not made needs no date
- **WHEN** today is `2026-12-29`, and an owner sends a tenancy starting `2027-02-01` with its contract not made and no date to the server
- **THEN** it is stored with its contract not made and no contract made date

#### Scenario: A started tenancy can have its contract not made
- **WHEN** today is `2026-12-29`, and an owner adds a tenancy starting `2026-12-01` with its contract not made
- **THEN** it is stored with its contract not made

#### Scenario: A fixed term ending before it starts is refused
- **WHEN** an owner adds a fixed-term tenancy from `1.1.2027` to `31.12.2026`
- **THEN** it is refused with the reason `tenancy_end_before_start`

#### Scenario: Invalid tenant details are refused
- **WHEN** an owner adds a tenancy with a tenant without a first name, or the email `aino@`, or the due day `0` or `32`
- **THEN** it is refused with the reason `tenant_name_required`, `email_invalid` or `tenancy_due_day_invalid` respectively

#### Scenario: The due day falls on the last day of a short month
- **WHEN** a tenancy's due day is 31
- **THEN** its due date in February 2027 is `2027-02-28`, and in April 2027 `2027-04-30`

#### Scenario: A second tenant's details are checked
- **WHEN** an owner adds a tenancy with `Aino Koski` and a second tenant with the last name `Lehtinen` and no first name
- **THEN** it is refused with the reason `tenant_name_required` on the second tenant, and nothing is stored

### Requirement: The tenancy page
Everyone with access to a flat SHALL be able to open its Tenancy page from the tenancy card on the flat's details page, or from *Aiemmat vuokrasuhteet* on it when the flat is vacant ("The flat details page"). The page SHALL show the current tenancy (the one running today, or else the next one to start): the full name of every tenant, each with call and email links of their own for the phone and email given, its status, the contract type, contract made, the start, the end or last rent day and the due day; for notice given, who gave notice and when; and the occupants in effect today, or the first ones when the tenancy starts later, with the next upcoming change and when the latest change started. Below it, a rent card SHALL show the tenancy's rent ("The rent of a tenancy") in effect today, or its first rent when the tenancy starts later, with its start date, or that it is not set; the next upcoming change; the rent periods, newest first, when there are more than one (one period is the rent and start date already shown); when this month has a one-off rent ("A one-off rent for a month"), this month's rent with its note; and the tenancy's one-off months, newest first, each with the month, the one-off rent, the usual rent (the rent periods') and the note. Owners SHALL see *Muuta* on the rent card ("Changing a tenancy's rent"), *Poikkeava kuukausi* ("A one-off rent for a month") and, when the rent has more than one period, *Peru viimeisin muutos* ("Undoing a tenancy's rent change"), and for owners each one-off month SHALL open its form. Below the rent card, a fees card titled *Maksut vuokran lisäksi* SHALL list the tenancy's fees that are not ended, each with its kind or description, its amount this month or its first amount when it starts later, for a per-occupant fee the amount per occupant and the occupants, its start date and the next upcoming change; the ended fees after them; that there are none when the tenancy has none; and the month's total the tenant pays, the rent (this month's one-off rent when it has one) and the fees. Owners SHALL see *Muuta* on the occupants row ("Changing the occupants"), *Lisää maksu* ("Adding a tenant fee") and each fee's *Muuta* ("Changing a tenant fee"). The flat's other tenancies (earlier ones, and one to come after the current one) SHALL be listed below, newest first, with their dates, status and latest rent. A tenancy whose contract isn't made ("Marking a tenancy's contract made") SHALL show *Sopimus tekemättä* beside its status, both as the current tenancy and in the list of other tenancies, and its *Sopimus tehty* SHALL read *Ei vielä*; the page of another tenancy ("The page of another tenancy") SHALL show it the same way. When the flat has no current tenancy, the page SHALL say that it is vacant, when the last tenancy ended if there was one, and offer to add a tenant. Owners SHALL see the buttons to add, edit, end and cancel, and to correct a recorded ending ("Correcting an ending"); members SHALL NOT. For everyone with access, each of the other tenancies SHALL open its own page ("The page of another tenancy"). The page SHALL offer owners to add an earlier tenancy. Ending SHALL NOT be offered for a tenancy that hasn't started.

#### Scenario: Opening the tenancy page from the details page
- **WHEN** Annika opens the details page of `Kuusikuja 3 B 12`, where `Aino Koski` lives, and selects its tenancy card
- **THEN** the Tenancy page of `Kuusikuja 3 B 12` opens and shows `Aino Koski`

#### Scenario: The rent card with its changes
- **WHEN** today is `2026-11-22`, and `Aino Koski`'s rent is 85000 cents from `2025-03-01` and 89000 cents from `2026-03-01`
- **THEN** the rent card shows `890,00 €/kk`, "1.3.2026 alkaen", the changes "1.3.2026 alkaen 890,00 €" above "1.3.2025 alkaen 850,00 €", and to Annika *Muuta* and *Peru viimeisin muutos*

#### Scenario: The rent card with a one-off month
- **WHEN** today is `2026-12-03`, `Aino Koski`'s rent is 89000 cents from `2026-03-01`, December 2026 has the one-off rent 60000 cents with the note `Remontti`, and Annika opens the Tenancy page
- **THEN** the rent card shows `890,00 €/kk`, this month's rent `600,00 €` with `Remontti`, and under the one-off months "Joulukuu 2026" `600,00 €` with "tavallisesti 890,00 €", which opens its form

#### Scenario: Adding a one-off month from the rent card
- **WHEN** `Aino Koski`'s rent is 89000 cents from `2026-03-01`, and Annika selects *Poikkeava kuukausi* on the rent card, chooses January 2027 and enters `600`
- **THEN** the form shows "tavallisesti 890,00 €" and "−290,00 €", and after saving the Tenancy page lists "Tammikuu 2027" under the one-off months

#### Scenario: The occupants and the fees with the month's total
- **WHEN** today is `2026-11-24`, `Aino Koski`'s rent is 89000 cents, she has one occupant from `2025-03-01` and two from `2026-09-01`, a water fee of 2200 cents per occupant and a parking fee of 1500 cents from `2026-02-01`
- **THEN** the page shows the occupants `2` with "1.9.2026 alkaen", the fees card lists `Vesimaksu` `44,00 €` with "22,00 €/asukas/kk × 2" and `Autopaikka` `15,00 €`, and the month's total `949,00 €`

#### Scenario: A tenancy without fees
- **WHEN** `Aino Koski`'s tenancy has no fees
- **THEN** the fees card says that no fees are paid on top of the rent, and shows *Lisää maksu* to Annika

#### Scenario: Other tenancies show their latest rent
- **WHEN** the flat lists `Pekka Virtanen`'s ended tenancy, whose rent was 82000 cents
- **THEN** his row shows `820,00 €/kk`

#### Scenario: A coming tenancy's contract not made is shown in the list
- **WHEN** today is `2026-12-29`, `Aino Koski`'s tenancy has the tenant's notice with the last rent day `2027-01-31`, and `Sara Niemi`'s tenancy from `2027-02-01` has its contract not made
- **THEN** the Tenancy page shows `Aino Koski` without *Sopimus tekemättä*, and `Sara Niemi`'s row under the other tenancies shows *Sopimus tekemättä*

#### Scenario: A contract made shows its date
- **WHEN** `Aino Koski`'s contract was made on `2025-02-12`
- **THEN** the Tenancy page shows *Sopimus tehty* `12.2.2025` and no *Sopimus tekemättä*

#### Scenario: A vacant flat offers to add a tenant
- **WHEN** today is `2027-01-10`, the flat's only tenancy ended on `2026-12-31`, and Annika opens the Tenancy page
- **THEN** the page says the flat is vacant since the tenancy ended on `31.12.2026`, lists that tenancy under the other tenancies, and shows "Lisää vuokralainen"

#### Scenario: Adding an earlier tenancy from the tenancy page
- **WHEN** `Aino Koski`'s open-ended tenancy runs, and Annika selects "Lisää aiempi vuokrasuhde" on the Tenancy page
- **THEN** the new tenant form opens

#### Scenario: Correcting an earlier tenancy from the list
- **WHEN** the flat lists `Pekka Virtanen`'s ended tenancy under the other tenancies, and Annika selects it and then *Muokkaa* on the page that opens
- **THEN** the correction form of `Pekka Virtanen`'s tenancy opens, and closing it returns to his page

#### Scenario: A tenancy that hasn't started can't be ended
- **WHEN** today is `2026-11-22`, and the flat's current tenancy, `Mikko Lehtinen`'s, starts on `2027-01-01`
- **THEN** the Tenancy page offers no "Päätä vuokrasuhde" for it

#### Scenario: A member sees the tenancy but can't change it
- **WHEN** Jussi, a member of the flat, opens its Tenancy page
- **THEN** he sees the tenants' names, contact links, the occupants, the rent card and the fees card, no button to add, edit, end or cancel, to change or undo the rent or the occupants, to add a one-off month, or to add or change a fee, and the one-off months don't open a form

#### Scenario: The rent card with one rent
- **WHEN** today is `2026-11-22`, and `Aino Koski`'s only rent is 89000 cents from `2025-03-01`
- **THEN** the rent card shows `890,00 €/kk` and "1.3.2025 alkaen" once, no list of rent changes, and to Annika *Muuta* but no *Peru viimeisin muutos*

#### Scenario: Each tenant has their own contact links
- **WHEN** a tenancy has `Aino Koski` with the phone `040 123 4567` and `Mikko Lehtinen` with the phone `050 765 4321` and the email `mikko@example.com`
- **THEN** the page shows a call link for `Aino Koski`, and a call link and an email link for `Mikko Lehtinen`, each link's accessible name naming its tenant

### Requirement: Correcting a tenancy
An owner SHALL be able to correct a tenancy's details: the tenants with their names, phones and emails, also adding and removing one ("The tenants of a tenancy"), the contract type, whether the contract is made and the date it was made, start, the fixed term's end and the due day, with the same checks as adding against the flat's other tenancies. When an ending is recorded, the corrected tenancy SHALL still fit it under the rules of "Ending a tenancy" and "Ending a fixed-term tenancy early", or the correction SHALL be refused with the reason `tenancy_correction_conflicts_ending`. The recorded ending itself SHALL be corrected separately ("Correcting an ending"). A correction made on details that have changed since the form was opened SHALL be refused with the reason `tenancy_changed`, so that a tenant added meanwhile is not lost. The correction SHALL change the tenancy in place, without a history. The rent SHALL NOT be changed in this form; the form SHALL offer owners *Muuta vuokraa*, which opens the tenancy's rent form ("Changing a tenancy's rent") and returns to the tenancy's page ("The page of another tenancy"), so every tenancy's rent can be changed, not only the current one's. A corrected start moves the first rent period with it ("Rent changes stay inside their tenancy"). The form SHALL have the same choice *Onko sopimus tehty?* as "Adding a tenant", showing the tenancy's own state and not following the start. Choosing *Ei vielä* SHALL store the contract as not made and drop its date, which undoes a contract marked made by mistake ("Marking a tenancy's contract made"); choosing *On tehty* SHALL need the date. A member SHALL NOT be able to correct a tenancy.

#### Scenario: Correcting the tenant's phone number
- **WHEN** Annika corrects the phone number of `Aino Koski` to `040 765 4321`
- **THEN** the Tenancy page shows `040 765 4321`, and no earlier number is kept

#### Scenario: Changing an earlier tenancy's rent from its correction form
- **WHEN** `Pekka Virtanen`'s ended tenancy ran from `2023-06-01` with the rent 82000 cents, and Annika opens its correction form, selects "Muuta vuokraa" and sets `850` from `1.6.2024`
- **THEN** `Pekka Virtanen`'s page opens, and its rent card shows `850,00 €/kk`

#### Scenario: A correction can't make tenancies overlap
- **WHEN** the previous tenancy ended on `2025-02-28`, and an owner corrects the next tenancy's start to `2025-02-15`
- **THEN** it is refused with the reason `tenancy_overlaps`, and the tenancy is unchanged

#### Scenario: A correction must fit a recorded ending
- **WHEN** `Aino Koski`'s open-ended tenancy has the tenant's notice with the last rent day `2026-12-31`, and an owner corrects it to fixed-term ending `30.11.2026`
- **THEN** it is refused with the reason `tenancy_correction_conflicts_ending`, and the tenancy is unchanged

#### Scenario: A tenant added meanwhile is not lost
- **WHEN** Annika opens the correction form of `Aino Koski`'s tenancy, the co-owner Jussi adds `Mikko Lehtinen` to it and saves, and Annika then saves her form with another due day
- **THEN** Annika's correction is refused with the reason `tenancy_changed`, and the tenancy still has both tenants and its earlier due day

#### Scenario: Undoing a contract marked made by mistake
- **WHEN** Annika marked `Sara Niemi`'s contract made on `2027-01-10` by mistake, opens *Muokkaa* on her tenancy, chooses *Ei vielä* and saves
- **THEN** `Sara Niemi`'s page shows *Sopimus tekemättä*, and *Sopimus tehty* reads *Ei vielä*

#### Scenario: The correction form shows the contract not made
- **WHEN** `Sara Niemi`'s contract isn't made, and Annika opens *Muokkaa* on her tenancy
- **THEN** the choice is *Ei vielä*, and the form shows no *Sopimus tehty*

#### Scenario: A member can't correct a tenancy
- **WHEN** Jussi, a member, sends a correction to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and the tenancy is unchanged

### Requirement: Occupants and fees of a new tenancy
The new tenant form SHALL ask for the number of occupants (`occupants_invalid`), defaulting to the number of tenants in the form until the owner changes it, saved as the tenancy's first occupants period from its start day. When the flat has a previous tenancy (the one that starts last before the new start date) with fees not ended on its last day, the form SHALL list them, each with its kind or description, basis and latest amount, unchecked, saying that a fee left unchecked is included in the rent. Each checked fee SHALL be saved as a fee of the new tenancy with the same kind, description, basis and amount from the new tenancy's start day. The form SHALL show the month's total the tenant pays: the rent and the checked fees with the occupants given. The occupants and the fees SHALL be stored together with the tenancy or not at all. Adding a tenancy SHALL NOT change another tenancy's occupants or fees.

#### Scenario: The occupants of a new tenancy
- **WHEN** Annika adds a tenancy starting `15.1.2027` with `2` occupants
- **THEN** the tenancy is stored with one occupants period, two from `2027-01-15` with no end

#### Scenario: The previous tenancy's fees are offered unchecked
- **WHEN** `Aino Koski`'s tenancy ends on `2026-12-31` with a water fee of 2200 cents per occupant and a parking fee of 1500 cents, and an owner opens the new tenant form with the start `1.1.2027`
- **THEN** the form lists `Vesimaksu` "22,00 €/asukas" and `Autopaikka` `15,00 €`, both unchecked

#### Scenario: A checked fee is copied to the new tenancy
- **WHEN** on that form Annika enters the rent `890`, `1` occupant and checks only `Vesimaksu`
- **THEN** the form shows "912,00 €" a month, and the new tenancy has a water fee of 2200 cents per occupant from `2027-01-01`, and no parking fee

#### Scenario: No fees are offered for the first tenancy
- **WHEN** the flat has no tenancy, and an owner opens the new tenant form
- **THEN** the form asks for the occupants with `1` and lists no fees

#### Scenario: The occupants follow the number of tenants
- **WHEN** an owner adds a second tenant in the new tenant form without touching the number of occupants
- **THEN** the number of occupants is `2`, and removing the second tenant makes it `1` again

#### Scenario: The owner's number of occupants stays
- **WHEN** an owner sets the number of occupants to `3` in the new tenant form and then adds a second tenant
- **THEN** the number of occupants is still `3`

#### Scenario: Correcting the tenants keeps the occupants
- **WHEN** a tenancy has one tenant and one occupant, and an owner adds a second tenant in the correction form
- **THEN** the tenancy still has one occupant
