## MODIFIED Requirements

### Requirement: Adding a tenant
An owner of a flat SHALL be able to add a tenant to it from the Tenancy page: the tenant's name, an optional phone number and email address, the contract type (open-ended or fixed-term), whether the contract is made, the start date, the end date for a fixed-term contract, the monthly rent and the due day. The form SHALL ask *Onko sopimus tehty?* with the choices *Ei vielä* and *On tehty*. *Ei vielä* SHALL ask for no date, and the tenancy SHALL be stored with its contract not made ("Marking a tenancy's contract made"). *On tehty* SHALL ask for *Sopimus tehty*, the date the contract was made, which SHALL default to the start date. Until the owner chooses, the choice SHALL be *Ei vielä* while the start entered is after today and *On tehty* otherwise, also before a start is entered. Changing *Sopimus tehty* or choosing a file for the lease SHALL count as choosing *On tehty*. When the start is before today, the owner SHALL be able to record the tenancy's ending in the same form: who gave notice, the notice date and the last rent day, under the rules of "Ending a tenancy" and "Ending a fixed-term tenancy early", with the same reasons. The tenancy SHALL record the user who added it. The owner SHALL be able to attach the signed lease in the same form ("Attaching the lease on the new tenant form"). After saving, the owner SHALL land on the Tenancy page, which shows the new tenancy. A member SHALL NOT be able to add a tenant.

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
A tenancy SHALL start and end on any day. The tenancies of a flat SHALL NOT overlap (`tenancy_overlaps`); a tenancy without an end runs indefinitely, so no tenancy can be added after it. An earlier tenancy MAY be added afterwards, before the others, to record the history: a fixed-term one with its term, and an open-ended one with its ending (see "Adding a tenant"), whose last rent day is then its end for the overlap. A tenancy SHALL NOT start before the start of the flat's first ownership period (`tenancy_start_before_ownership`). *Contract made* SHALL NOT be in the future (`tenancy_contract_made_in_future`). A contract not made SHALL have no date, and SHALL NOT limit the start: a tenancy MAY start on any day before or after today with its contract not made. A fixed-term tenancy SHALL have an end date after its start (`tenancy_end_before_start`); an open-ended one SHALL have none until it is ended. The name SHALL NOT be empty (`tenant_name_required`) and SHALL be at most 100 characters (`tenant_name_too_long`); the phone number SHALL be at most 30 characters (`tenant_phone_too_long`); the email address, when given, SHALL be valid (`email_invalid`). The due day SHALL be a whole number from 1 to 31 (`tenancy_due_day_invalid`), and in a month with fewer days it SHALL be the month's last day.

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
- **WHEN** an owner adds a tenancy with an empty name, or the email `aino@`, or the due day `0` or `32`
- **THEN** it is refused with the reason `tenant_name_required`, `email_invalid` or `tenancy_due_day_invalid` respectively

#### Scenario: The due day falls on the last day of a short month
- **WHEN** a tenancy's due day is 31
- **THEN** its due date in February 2027 is `2027-02-28`, and in April 2027 `2027-04-30`

### Requirement: The tenancy page
Everyone with access to a flat SHALL be able to open its Tenancy page from the tenancy card on the flat's details page, or from *Aiemmat vuokrasuhteet* on it when the flat is vacant ("The flat details page"). The page SHALL show the current tenancy (the one running today, or else the next one to start): the tenant's name, its status, call and email links for the phone and email given, the contract type, contract made, the start, the end or last rent day and the due day; for notice given, who gave notice and when; and the occupants in effect today, or the first ones when the tenancy starts later, with the next upcoming change and when the latest change started. Below it, a rent card SHALL show the tenancy's rent ("The rent of a tenancy") in effect today, or its first rent when the tenancy starts later, with its start date, or that it is not set; the next upcoming change; the rent periods, newest first, when there are more than one (one period is the rent and start date already shown); when this month has a one-off rent ("A one-off rent for a month"), this month's rent with its note; and the tenancy's one-off months, newest first, each with the month, the one-off rent, the usual rent (the rent periods') and the note. Owners SHALL see *Muuta* on the rent card ("Changing a tenancy's rent"), *Poikkeava kuukausi* ("A one-off rent for a month") and, when the rent has more than one period, *Peru viimeisin muutos* ("Undoing a tenancy's rent change"), and for owners each one-off month SHALL open its form. Below the rent card, a fees card titled *Maksut vuokran lisäksi* SHALL list the tenancy's fees that are not ended, each with its kind or description, its amount this month or its first amount when it starts later, for a per-occupant fee the amount per occupant and the occupants, its start date and the next upcoming change; the ended fees after them; that there are none when the tenancy has none; and the month's total the tenant pays, the rent (this month's one-off rent when it has one) and the fees. Owners SHALL see *Muuta* on the occupants row ("Changing the occupants"), *Lisää maksu* ("Adding a tenant fee") and each fee's *Muuta* ("Changing a tenant fee"). The flat's other tenancies (earlier ones, and one to come after the current one) SHALL be listed below, newest first, with their dates, status and latest rent. A tenancy whose contract isn't made ("Marking a tenancy's contract made") SHALL show *Sopimus tekemättä* beside its status, both as the current tenancy and in the list of other tenancies, and its *Sopimus tehty* SHALL read *Ei vielä*; the page of another tenancy ("The page of another tenancy") SHALL show it the same way. When the flat has no current tenancy, the page SHALL say that it is vacant, when the last tenancy ended if there was one, and offer to add a tenant. Owners SHALL see the buttons to add, edit, end and cancel, and to correct a recorded ending ("Correcting an ending"); members SHALL NOT. For everyone with access, each of the other tenancies SHALL open its own page ("The page of another tenancy"). The page SHALL offer owners to add an earlier tenancy. Ending SHALL NOT be offered for a tenancy that hasn't started.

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
- **THEN** he sees the tenant's name, contact links, the occupants, the rent card and the fees card, no button to add, edit, end or cancel, to change or undo the rent or the occupants, to add a one-off month, or to add or change a fee, and the one-off months don't open a form

#### Scenario: The rent card with one rent
- **WHEN** today is `2026-11-22`, and `Aino Koski`'s only rent is 89000 cents from `2025-03-01`
- **THEN** the rent card shows `890,00 €/kk` and "1.3.2025 alkaen" once, no list of rent changes, and to Annika *Muuta* but no *Peru viimeisin muutos*

### Requirement: Notice periods
The earliest last rent day SHALL be calculated from the notice date, who gave notice and the tenancy, by CONCEPT.md §4.2: the notice period runs from the last day of the month in which notice was given, and the last rent day is the last day of the month the period ends in. The tenant's notice period SHALL be 1 month. The landlord's SHALL be, for a contract made before `2026-10-01`, 6 months if the tenancy has lasted at least 1 year on the notice date and otherwise 3; and for a contract made on or after `2026-10-01`, 4 months if it has lasted at least 2 years and otherwise 3. A contract not made ("Marking a tenancy's contract made") SHALL count as made on or after `2026-10-01`: it can only be made from now on. An agreed ending, a court's permission and another legal ground SHALL have no notice period. The landlord's hint in the ending form SHALL give the date the contract was made, or for a contract not made say that the rule for contracts made from `1.10.2026` applies.

**No Playwright test:** a pure calculation; Vitest covers it, and "Ending a tenancy" shows the suggested date in the browser.

#### Scenario: The tenant's notice ends at the end of the next month
- **WHEN** the tenant gives notice on `2026-11-22`
- **THEN** the earliest last rent day is `2026-12-31`

#### Scenario: Landlord's notice under an older contract after a year
- **WHEN** the contract was made on `2025-02-12`, the tenancy started on `2025-03-01`, and the landlord gives notice on `2026-11-22`
- **THEN** the notice period is 6 months, and the earliest last rent day is `2027-05-31`

#### Scenario: Landlord's notice under an older contract within the first year
- **WHEN** the contract was made on `2026-05-20`, the tenancy started on `2026-06-01`, and the landlord gives notice on `2026-11-22`
- **THEN** the notice period is 3 months, and the earliest last rent day is `2027-02-28`

#### Scenario: Landlord's notice under a newer contract within two years
- **WHEN** the contract was made on `2026-10-15`, the tenancy started on `2026-11-01`, and the landlord gives notice on `2028-03-10`
- **THEN** the notice period is 3 months, and the earliest last rent day is `2028-06-30`

#### Scenario: Landlord's notice under a newer contract after two years
- **WHEN** the contract was made on `2026-10-01`, the tenancy started on `2026-10-01`, and the landlord gives notice on `2028-11-10`
- **THEN** the notice period is 4 months, and the earliest last rent day is `2029-03-31`

#### Scenario: Landlord's notice under a contract not made
- **WHEN** the contract isn't made, the tenancy started on `2025-03-01`, and the landlord gives notice on `2026-11-22`
- **THEN** the notice period is 3 months, as for a newer contract within two years, and the earliest last rent day is `2027-02-28`

#### Scenario: The ending form's hint for a contract not made
- **WHEN** the same tenancy's contract isn't made, and Annika chooses the landlord's notice on `22.11.2026` in its ending form
- **THEN** the hint says that the rule for contracts made from `1.10.2026` applies, the notice period is 3 months and the earliest last rent day is `28.2.2027`

### Requirement: Correcting a tenancy
An owner SHALL be able to correct a tenancy's details: the name, phone, email, contract type, whether the contract is made and the date it was made, start, the fixed term's end and the due day, with the same checks as adding against the flat's other tenancies. When an ending is recorded, the corrected tenancy SHALL still fit it under the rules of "Ending a tenancy" and "Ending a fixed-term tenancy early", or the correction SHALL be refused with the reason `tenancy_correction_conflicts_ending`. The recorded ending itself SHALL be corrected separately ("Correcting an ending"). The correction SHALL change the tenancy in place, without a history. The rent SHALL NOT be changed in this form; the form SHALL offer owners *Muuta vuokraa*, which opens the tenancy's rent form ("Changing a tenancy's rent") and returns to the tenancy's page ("The page of another tenancy"), so every tenancy's rent can be changed, not only the current one's. A corrected start moves the first rent period with it ("Rent changes stay inside their tenancy"). The form SHALL have the same choice *Onko sopimus tehty?* as "Adding a tenant", showing the tenancy's own state and not following the start. Choosing *Ei vielä* SHALL store the contract as not made and drop its date, which undoes a contract marked made by mistake ("Marking a tenancy's contract made"); choosing *On tehty* SHALL need the date. A member SHALL NOT be able to correct a tenancy.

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

#### Scenario: Undoing a contract marked made by mistake
- **WHEN** Annika marked `Sara Niemi`'s contract made on `2027-01-10` by mistake, opens *Muokkaa* on her tenancy, chooses *Ei vielä* and saves
- **THEN** `Sara Niemi`'s page shows *Sopimus tekemättä*, and *Sopimus tehty* reads *Ei vielä*

#### Scenario: The correction form shows the contract not made
- **WHEN** `Sara Niemi`'s contract isn't made, and Annika opens *Muokkaa* on her tenancy
- **THEN** the choice is *Ei vielä*, and the form shows no *Sopimus tehty*

#### Scenario: A member can't correct a tenancy
- **WHEN** Jussi, a member, sends a correction to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and the tenancy is unchanged


## ADDED Requirements

### Requirement: Marking a tenancy's contract made
A tenancy MAY be stored before its contract is made ("Adding a tenant"); its contract is then *not made* until it is marked made. A contract not made SHALL change nothing else: the tenancy SHALL have its start date, its rent, payments, reminders, rent invoices and the year summary SHALL work as for any tenancy, and the landlord's notice period SHALL follow "Notice periods".

On the tenancy's page ("The page of another tenancy"), whoever may correct the tenancy ("Correcting a tenancy") SHALL see *Merkitse sopimus tehdyksi* on a tenancy whose contract isn't made. It SHALL open a dialog *Merkitse sopimus tehdyksi* with:
- *Sopimus tehty*, the date the contract was made, today by default, which SHALL NOT be in the future (`tenancy_contract_made_in_future`)
- an optional file for the signed lease: the file button of "Document files" and the warning that a lease usually holds the tenant's personal identity code ("A note on personal identity codes in documents")
- the buttons *Merkitse tehdyksi* and *Peru*

Saving SHALL store the date as the contract made date and end the contract's state of not made. With a file chosen, it SHALL then store the lease as on the new tenant form ("Attaching the lease on the new tenant form"): a document of the kind *Vuokrasopimus* naming the tenancy, named *Vuokrasopimus* followed by the tenant's name and dated on the contract made date. A file the browser can't use SHALL be shown under the field with its reason, and nothing SHALL be stored. When the mark is stored but the lease isn't, the mark SHALL stay, and the tenancy's page SHALL show at its top, once, that the contract was marked made but the lease wasn't saved, with the reason, and that the lease can be added from the *Vuokrasopimus* card. A tenancy whose contract is already made SHALL be refused with the reason `tenancy_contract_already_made`, for example when another owner marked it meanwhile. When an ending is recorded, it SHALL still fit the tenancy with the contract made date under the rules of "Ending a tenancy" and "Ending a fixed-term tenancy early", or the mark SHALL be refused with the reason `tenancy_correction_conflicts_ending`, as a correction is. Marking SHALL be logged as `tenancy.contract_made` with the flat's and the tenancy's ids, and recorded as a change of the flat ("Recording a flat's changes"). A contract marked made by mistake is undone in the correction form ("Correcting a tenancy").

#### Scenario: Marking the contract made
- **WHEN** today is `2027-01-10`, `Sara Niemi`'s tenancy of `Koivupolku 7 A 4` from `2027-02-01` has its contract not made, and Annika selects *Merkitse sopimus tehdyksi*, keeps `10.1.2027` and selects *Merkitse tehdyksi*
- **THEN** the Tenancy page shows *Sopimus tehty* `10.1.2027` and no *Sopimus tekemättä*

#### Scenario: Marking the contract made with the signed lease
- **WHEN** Annika marks `Sara Niemi`'s contract made on `10.1.2027` with `vuokrasopimus_sara.pdf` chosen
- **THEN** the *Vuokrasopimus* card shows `Vuokrasopimus Sara Niemi`, `10.1.2027` and PDF

#### Scenario: The contract can't be marked made in the future
- **WHEN** today is `2027-01-10`, and Annika marks `Sara Niemi`'s contract made on `11.1.2027`
- **THEN** the dialog shows the reason `tenancy_contract_made_in_future` under *Sopimus tehty*, and the contract stays not made

#### Scenario: A file that can't be used stops the mark
- **WHEN** Annika chooses `sopimus.docx` in the dialog and selects *Merkitse tehdyksi*
- **THEN** the field says that the document must be a JPEG, PNG or WebP image or a PDF, the contract stays not made, and no document is stored

#### Scenario: The mark stays when the lease isn't stored
- **WHEN** Annika's storage quota is full, and she marks `Sara Niemi`'s contract made with `vuokrasopimus_sara.pdf`
- **THEN** the page shows *Sopimus tehty* `10.1.2027`, and at its top that the lease wasn't saved because the storage is full, and the *Vuokrasopimus* card lists no lease

#### Scenario: A contract already made can't be marked again
- **WHEN** Pekka marked `Sara Niemi`'s contract made, and Annika's dialog, opened before that, sends the mark to the server
- **THEN** it is refused with the reason `tenancy_contract_already_made`, and the contract made date stays Pekka's

#### Scenario: The contract made date must fit a recorded ending
- **WHEN** today is `2026-11-22`, `Aino Koski`'s tenancy from `2025-03-01` has its contract not made and the landlord's notice given on `2026-11-22` with the last rent day `2027-02-28`, and Annika marks the contract made on `12.2.2025`
- **THEN** it is refused with the reason `tenancy_correction_conflicts_ending`, because the landlord's notice period would be 6 months, and the contract stays not made

#### Scenario: A contract made has no mark
- **WHEN** `Aino Koski`'s contract was made on `2025-02-12`, and Annika opens the Tenancy page
- **THEN** the page shows no *Merkitse sopimus tehdyksi*

#### Scenario: A member can't mark a contract made
- **WHEN** Jussi, a member of the flat, opens `Sara Niemi`'s page and sends the mark to the server
- **THEN** the page shows him *Sopimus tekemättä* without *Merkitse sopimus tehdyksi*, the mark is refused with the reason `sharing_owner_only`, and the contract stays not made

#### Scenario: Marking is logged
- **WHEN** Annika marks `Sara Niemi`'s contract made
- **THEN** `tenancy.contract_made` is logged at `info` with the flat's and the tenancy's ids, and without the date or the tenant's name

### Requirement: Existing tenancies have their contract made
The tenancies stored before contracts could be not made SHALL count as made on their stored contract made date, with nothing for the user to do.

**No Playwright test:** a one-time database migration; a Workers test applies it to data stored in the previous schema.

#### Scenario: A tenancy from before keeps its date
- **WHEN** `Aino Koski`'s tenancy was stored with the contract made `2025-02-12` before the migration
- **THEN** after it her contract is made on `2025-02-12`
