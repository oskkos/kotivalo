## MODIFIED Requirements

### Requirement: Adding a flat
A signed-in user SHALL be able to add a flat with its street address, postcode, city, room count, floor area and the date they have owned it since ("Owned since", with no default), and optionally its housing company details ("Housing company details of a flat"). The room count SHALL be one of 1, 2, 3 or 4 and more ("Yksiö", "Kaksio", "Kolmio", "4h+"). The floor area SHALL be between 1 and 10 000 m² with at most one decimal, written with a comma or a point. The postcode SHALL be five digits. Every field except the housing company details SHALL be required. The user who adds a flat SHALL get access to it as an owner and own 100 % of it from the "Owned since" date (see "The first ownership period"). After saving, the user SHALL land on the new flat's details page ("The flat details page"), and the flats list SHALL show the new flat. Invalid details SHALL show an error under the field and SHALL NOT be saved.

#### Scenario: Adding a flat opens its details page
- **WHEN** a user adds `Kuusikuja 3 B 12`, `33100`, `Tampere`, Kaksio, `48,5`, owned since `12.6.2022`
- **THEN** they land on the details page of `Kuusikuja 3 B 12`, which says that the flat is vacant and shows *Lisää vuokralainen*, and back on `/` the list shows `Kuusikuja 3 B 12` with `Tampere · Kaksio 48,5 m²`

#### Scenario: Every new flat opens its details page
- **WHEN** a user who already has the flat `Kuusikuja 3 B 12` and Kotivalo Plus adds `Koivupolku 7 A 4`
- **THEN** they land on the details page of `Koivupolku 7 A 4`

#### Scenario: The user who adds a flat gets access as an owner
- **WHEN** a user adds a flat
- **THEN** the flat is stored with that user's access as `owner`, and no other user has access to it

#### Scenario: An invalid postcode is not saved
- **WHEN** a user enters the postcode `3310` and saves
- **THEN** the postcode field shows that a postcode has five digits, and no flat is added

#### Scenario: An invalid floor area is not saved
- **WHEN** a user enters the floor area `0` or `48,55` and saves
- **THEN** the floor area field shows an error, and no flat is added

#### Scenario: A flat without "Owned since" is not saved
- **WHEN** a user fills in every other field of a new flat, leaves "Owned since" empty and saves
- **THEN** the "Owned since" field shows the reason `date_invalid`, and no flat is added

### Requirement: The flat details page
Everyone with access to a flat SHALL be able to open its details page, the flat's main page, by selecting its card on the flats list. The page SHALL show:
- the street address, postcode, city, room count and floor area, and the current owners with their shares as on the card ("Listing flats"), opening the Ownership and sharing page
- for the current tenancy ("The tenancy page"), this month's rent card: the month, its expected rent with the tenant fees as one total ("Expected rent of a month") and status ("The rent status of a month"), with "Merkitse maksetuksi" for owners while the month is not paid (*Lisää maksu* when partly paid), and a link to the month's payments page
- a warning about earlier months not fully paid ("Months not fully paid"), naming the month when there is one and the number of months otherwise, opening the rent payments page
- the tenancy card: the tenant's name with the contract type, start, occupants and due day, and the tenancy's rent in effect today ("The rent of a tenancy"), or its first rent when it starts later, with the next upcoming change and the sum of its fees this month when it has any, opening the Tenancy page
- the charges: the maintenance charge in effect today, or that it is not set; each financing charge in effect today with its name ("Adding a financing charge"), or that none is, with the treatment once; and the accumulated capitalised financing charges when above zero ("Accumulated capitalised financing charges"), under the heading *Vastikkeet*, opening the charge amounts page ("The charge amounts page"); or, for a flat that has never had a charge, the prompt of "A prompt to add a flat's charges" instead
- below them, *Vastikkeet kuukausittain*, opening the charges page ("The charges page"), with this year's charges so far ("Charges of a month") when above zero; not with the prompt
- below the charges and apart from them, the usage charges under the heading *Käyttömaksut*: each usage charge in effect today with its name and its amount this month ("Usage charges of a month"), for a per-occupant charge with the amount per occupant and the occupants, and for a one-off amount this month ("A one-off usage charge for a month") the words *Poikkeava kuukausi* and the usual amount instead, or that there are none, opening the usage charges page ("The usage charges page"); and below them, when the flat has a usage charge, in effect today or not, *Käyttömaksut kuukausittain*, opening the usage charges by month page ("The usage charges by month page"), with this year's usage charges so far when above zero
- the three latest entries by date ("The entries page"), each opening its details, and a link to the Entries page; or that there are no entries yet
- below the entries, *Tulot ja kulut*, opening the income and costs page ("The income and costs page")
- below them, the *Dokumentit* section: the three latest documents by date ("The documents page"), each opening its details, with *Kaikki* and their number opening the documents page; or that there are no documents yet; and for owners *Lisää dokumentti* ("Adding a document")
- in the header, a back link to the flats list, Edit, and a menu with Edit flat, Charges (*Vastikkeet*), Rent payments, Entries, Documents (*Dokumentit*) and Ownership and sharing for everyone, and for owners End tenancy while the current tenancy runs without a recorded ending and Add tenant; and below them, apart from the others, *Arkistoi asunto* for everyone (*Palauta listalle* when the user has archived the flat, "Archiving a flat") and, for owners, *Poista asunto* ("Deleting a flat")
- when the user has archived the flat, at the top a band *Arkistoitu* with the date and *Palauta listalle* ("Restoring an archived flat")

When the flat has no current tenancy, the rent card SHALL be replaced by a note that the flat is vacant, since when if a tenancy has ended, Add tenant for owners, and, when the flat has had a tenancy, *Aiemmat vuokrasuhteet* for everyone with access, opening the Tenancy page ("The tenancy page"). When the current tenancy starts after this month, the rent card SHALL show *No rent this month* with the start date. Members SHALL NOT see "Merkitse maksetuksi", End tenancy, Add tenant, *Lisää dokumentti* or *Poista asunto*. An archived flat's page SHALL otherwise work as before. A user without access SHALL see that the flat was not found.

#### Scenario: Selecting a flat opens its details page
- **WHEN** a user selects the card of `Kuusikuja 3 B 12` on `/`
- **THEN** the details page of `Kuusikuja 3 B 12` opens, showing `Kuusikuja 3 B 12`, `33100 Tampere`, Kaksio and `48,5 m²`

#### Scenario: The rent card shows this month's status
- **WHEN** today is `2026-11-22`, `Aino Koski` rents the flat from `2025-03-01` with the due day 5 and the rent 89000 cents, November has no payments, and Annika, an owner, opens the details page
- **THEN** the rent card shows "Marraskuun vuokra", `890,00 €`, "Myöhässä 17 pv" and "Merkitse maksetuksi"

#### Scenario: A paid month has no record button
- **WHEN** November has a payment of 89000 cents on `2026-11-03`
- **THEN** the rent card shows "Maksettu 3.11." and no "Merkitse maksetuksi"

#### Scenario: A member sees the status but can't record a payment
- **WHEN** Jussi, a member of the flat, opens the details page
- **THEN** he sees the rent card with its status, no "Merkitse maksetuksi", and no End tenancy, Add tenant or *Poista asunto* in the menu, but *Arkistoi asunto*

#### Scenario: Earlier months not fully paid are warned about
- **WHEN** today is `2026-11-22`, and October 2026 has no payments
- **THEN** the page warns that October's rent is not marked paid, and selecting the warning opens the rent payments page

#### Scenario: A vacant flat
- **WHEN** today is `2027-01-10`, and the flat's only tenancy ended on `2026-12-31`
- **THEN** the page shows no rent card and no rent, says the flat is vacant since `31.12.2026`, and shows "Lisää vuokralainen" to an owner

#### Scenario: A tenancy that starts later
- **WHEN** today is `2026-11-22`, and the flat's only tenancy, `Mikko Lehtinen`'s, starts on `2027-01-01` with the rent 91000 cents
- **THEN** the rent card shows "Alkaa 1.1.2027" and no "Merkitse maksetuksi", and the tenancy card shows `910,00 €/kk`

#### Scenario: The tenancy card shows the rent and its upcoming change
- **WHEN** today is `2026-11-22`, and `Aino Koski`'s rent is 89000 cents from `2026-03-01` and 92000 cents from `2027-03-01`
- **THEN** the tenancy card shows `890,00 €/kk` and the change to `920,00 €` on `1.3.2027`

#### Scenario: The charges with the capitalised total
- **WHEN** today is `2026-11-22`, the maintenance charge is 21400 cents, and the financing charge 8600 cents capitalised from `2025-03-01`
- **THEN** the page shows under *Vastikkeet* `214,00 €/kk` and `86,00 €/kk` with "Rahastoitu", no rent, and the accumulated capitalised financing charges

#### Scenario: Each financing charge in effect today
- **WHEN** today is `2026-11-23`, `Putkiremontti` is 8600 cents from `2025-03-01`, `Julkisivu` 4200 cents from `2026-01-01`, `Hissiremontti` 2400 cents from `2025-03-01` and 0 cents from `2026-01-01`, and the treatment capitalised from `2025-03-01`
- **THEN** the page shows `Putkiremontti` `86,00 €/kk` and `Julkisivu` `42,00 €/kk`, "Rahastoitu" once, and no `Hissiremontti`

#### Scenario: This year's charges open the charges page
- **WHEN** today is `2026-11-23`, the maintenance charge is 21400 cents from `2026-01-01`, and the financing charge 8600 cents from `2025-03-01`
- **THEN** the page shows "Vastikkeet kuukausittain" with `3 300,00 €` this year so far, and selecting it opens the charges page

#### Scenario: The latest entries
- **WHEN** the flat has entries on `2026-11-12`, `2026-11-03`, `2026-10-28` and `2026-10-15`
- **THEN** the page lists the entries of 12.11., 3.11. and 28.10., and "Kaikki" opens the Entries page

#### Scenario: Another user can't open the details page
- **WHEN** a user without access opens `/properties/<id of Annika's flat>`
- **THEN** they see that the flat was not found

#### Scenario: The rent card includes the tenant fees
- **WHEN** today is `2026-11-24`, `Aino Koski`'s rent is 89000 cents, she has two occupants, a water fee of 2200 cents per occupant and a parking fee of 1500 cents, and November has no payments
- **THEN** the rent card shows "Marraskuun vuokra" `949,00 €` without the breakdown, and the tenancy card shows `890,00 €/kk` and "+ maksut 59,00 €"

#### Scenario: The usage charges apart from the charges
- **WHEN** today is `2026-11-24`, the maintenance charge is 21400 cents, the water usage charge 2200 cents per occupant from `2026-01-01` with two occupants, and the parking usage charge 1500 cents from `2026-02-01`
- **THEN** the page shows under *Vastikkeet* only the maintenance charge, and under *Käyttömaksut* `Vesimaksu` `44,00 €/kk` with "22,00 €/asukas · 2 asukasta" and `Autopaikka` `15,00 €/kk`, and selecting *Käyttömaksut kuukausittain* opens the usage charges by month page

#### Scenario: A one-off usage charge this month on the flat details page
- **WHEN** today is `2026-11-24`, the water usage charge is 2200 cents per occupant from `2026-01-01` with two occupants, and November 2026 has the one-off amount 1000 cents
- **THEN** the page shows under *Käyttömaksut* `Vesimaksu` `10,00 €/kk` with "Poikkeava kuukausi" and "tavallisesti 44,00 €", not the amount per occupant

#### Scenario: A flat without usage charges on the details page
- **WHEN** the flat has no usage charges
- **THEN** the *Käyttömaksut* section says that there are none, opens the usage charges page, and shows no *Käyttömaksut kuukausittain*

#### Scenario: The latest documents
- **WHEN** the flat has the documents `Yhtiökokous 2026` dated `2026-05-15`, `Tilinpäätös 2025` dated `2026-04-28`, `Vastikkeet 2026` dated `2026-01-02` and `Isännöitsijäntodistus` dated `2025-01-10`
- **THEN** the *Dokumentit* section lists `Yhtiökokous 2026`, `Tilinpäätös 2025` and `Vastikkeet 2026`, and "Kaikki (4)" opens the documents page

#### Scenario: A flat without documents on the details page
- **WHEN** the flat has no documents, and Annika, an owner, opens the details page
- **THEN** the *Dokumentit* section says that there are no documents yet and shows *Lisää dokumentti*

#### Scenario: An ended usage charge keeps the months link
- **WHEN** today is `2026-11-24`, and the flat's only usage charge, `Vesimaksu`, was 2200 cents from `2026-01-01` and 0 cents from `2026-06-01`
- **THEN** the *Käyttömaksut* section says that there are none, and *Käyttömaksut kuukausittain* opens the usage charges by month page

#### Scenario: The earlier tenancies of a vacant flat
- **WHEN** today is `2027-01-10`, the flat's only tenancy, `Aino Koski`'s, ended on `2026-12-31`, and Jussi, a member of the flat, selects *Aiemmat vuokrasuhteet* on the details page
- **THEN** the Tenancy page opens and lists `Aino Koski`'s tenancy

#### Scenario: A flat that has had no tenancy
- **WHEN** the flat has never had a tenancy, and Annika opens its details page
- **THEN** it says that the flat is vacant and shows no *Aiemmat vuokrasuhteet*

#### Scenario: The flat details page opens the income and costs page
- **WHEN** Annika selects *Tulot ja kulut* on the details page of `Kuusikuja 3 B 12`
- **THEN** the income and costs page of `Kuusikuja 3 B 12` opens

## ADDED Requirements

### Requirement: A prompt to add a flat's charges
When a flat has never had a charge, no maintenance charge period and no financing charge ("Charges are recorded as monthly periods", "Adding a financing charge"), its details page SHALL show, to a user who can record on the flat ("What a member with recording rights may do", "What a read-only flat allows"), under the heading *Vastikkeet* a prompt instead of the charges' rows and *Vastikkeet kuukausittain*: that the housing company's charges are needed to work out the form 7H figures (capitalised financing charges are not reported on it), and *Lisää vastikkeet*, which opens the charge amounts page ("The charge amounts page"). The *Käyttömaksut* section SHALL stay as it is. Once the flat has a maintenance charge period or a financing charge, in effect today or not, the page SHALL show the charges as before and not the prompt. Undoing the flat's only charge ("Undoing the latest charge change") leaves it as if it had never had one, so the prompt SHALL show again. A user who can't record on the flat SHALL see the charges' rows as before. The prompt SHALL be the same for every flat, also one added long ago, and SHALL NOT be dismissed or remembered.

#### Scenario: A new flat prompts for its charges
- **WHEN** Annika adds `Kuusikuja 3 B 12` and lands on its details page
- **THEN** the *Vastikkeet* section shows the prompt and *Lisää vastikkeet*, no "Vastikkeet kuukausittain", and the *Käyttömaksut* section says that there are none

#### Scenario: The prompt opens the charge amounts page
- **WHEN** Annika selects *Lisää vastikkeet* on the details page of a flat without charges
- **THEN** the charge amounts page of the flat opens

#### Scenario: A charge set ends the prompt
- **WHEN** Annika sets the maintenance charge 21400 cents from `2027-01-01`, and today is `2026-12-22`
- **THEN** the details page shows under *Vastikkeet* that the maintenance charge is not set today, and no prompt

#### Scenario: Undoing the only charge brings the prompt back
- **WHEN** the flat's only charge is the maintenance charge 21400 cents from `2025-06-01`, and Annika undoes it
- **THEN** the details page shows the prompt and *Lisää vastikkeet* again

#### Scenario: A financing charge alone ends the prompt
- **WHEN** the flat has no maintenance charge and the financing charge `Putkiremontti` 8600 cents from `2025-03-01`
- **THEN** the details page shows the charges' rows, and no prompt

#### Scenario: A usage charge alone keeps the prompt
- **WHEN** the flat has no maintenance or financing charge and the water usage charge 2200 cents per occupant from `2026-01-01`
- **THEN** the *Vastikkeet* section shows the prompt, and the *Käyttömaksut* section shows `Vesimaksu`

#### Scenario: A member without recording rights sees no prompt
- **WHEN** the flat has never had a charge, and Jussi, a member without recording rights, opens its details page
- **THEN** the *Vastikkeet* section says that the maintenance charge and the financing charge are not set, and shows no *Lisää vastikkeet*

#### Scenario: A read-only flat shows no prompt
- **WHEN** the flat has never had a charge and is read-only for Annika ("Flats over the free tier's limit")
- **THEN** its details page shows no *Lisää vastikkeet*
