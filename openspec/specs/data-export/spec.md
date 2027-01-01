# data-export Specification

## Purpose
Downloading one's own data from the account page (*Omat tiedot*, *Lataa tiedot*): one ZIP with a spreadsheet per kind of data for every flat the user has access to, archived ones included, and their own ownership periods of former flats, the receipts and documents as files in a folder per flat, spreadsheets in the user's language and number format, built in the browser, and what happens when the connection is lost or a file fails.
## Requirements
### Requirement: Downloading one's data
A signed-in user SHALL be able to download their data from the account page: the section _Omat tiedot_ SHALL say what the download holds and SHALL have the button _Lataa tiedot_. Selecting it SHALL save one ZIP file named `kotivalo-<YYYY-MM-DD>.zip`, dated by the day in Finland. The ZIP SHALL hold one spreadsheet file (CSV) per kind of data, named in the user's language, a folder of receipts, a folder of documents and a text file about the export. While the files are fetched, the button SHALL be disabled and SHALL show how many of them have been fetched. Owners and members SHALL both be able to download. A user without flats SHALL get the account file, the text file and spreadsheets with headings only.

#### Scenario: Downloading the data of a flat with an entry
- **WHEN** `Annika`, who owns `Kuusikuja 3 B 12` with an expense of 186,00 € for Insurance on 2026-02-01, selects _Lataa tiedot_ on `/account` on 2026-11-30, with Finnish as her language
- **THEN** the browser saves `kotivalo-2026-11-30.zip`, which holds `tili.csv`, `asunnot.csv`, `omistus.csv`, `vuokrasuhteet.csv`, `vuokrat.csv`, `asukkaat.csv`, `maksut-vuokran-lisaksi.csv`, `vuokranmaksut.csv`, `vakuuksien-palautukset.csv`, `kirjaukset.csv`, `vastikkeet.csv`, `rahoitusvastikkeen-kasittely.csv`, `kayttomaksut.csv`, `dokumentit.csv` and `lue-minut.txt`, and `kirjaukset.csv` has a row for `Kuusikuja 3 B 12` with `2026-02-01`, Vakuutus and `186,00`

#### Scenario: A member downloads a shared flat
- **WHEN** `Jussi`, a member of `Kuusikuja 3 B 12` with a 0 % share, selects _Lataa tiedot_
- **THEN** the ZIP's `asunnot.csv` has `Kuusikuja 3 B 12` with the role Jäsen, and its entries are in `kirjaukset.csv`

#### Scenario: A user without flats
- **WHEN** a user who has no flat and never had one selects _Lataa tiedot_
- **THEN** the ZIP has `tili.csv` with their name and email address, `lue-minut.txt`, and the other spreadsheets with their heading row only

### Requirement: What the data export contains
The export SHALL hold every flat the user has access to, archived ones included, with all of its data:
- the flat's details and the user's role, a member's with whether they have recording rights (*Jäsen, saa kirjata* in Finnish)
- the ownership periods of every owner, each owner by display name
- the tenancies with their tenants' full names together, rent account (IBAN and holder) and reference number on a flat Plus covers (left out otherwise, as in the app), rents, one-off rents, occupants and tenant fees
- the tenancies' tenants (`vuokralaiset.csv` in Finnish), a row for each in their order, with the flat, the tenancy's start, the first name, the last name, the phone number and the email address; the file SHALL be in the export with only its header when there are none
- the rent payments, the deposit returns and the entries, an improvement with its deduction choice
- the charges with their one-off amounts, the financing charge treatment and the usage charges with their one-off amounts
- the documents
- the building's contacts with all their details (`talon-yhteystiedot.csv` in Finnish) and its notes, a row for each with its heading (`talon-muistiinpanot.csv`); each file SHALL be in the export with only its header when there are none

The flats the user formerly owned, without access now (as in "A former owner's year summary"), SHALL contribute only:
- the flat's address (street address, postcode and city)
- the user's own ownership periods

The export SHALL NOT hold:
- flats the user never had access to or a share in
- any other user's email address
- sessions, sign-in codes, invitations or logs
- computed figures: rent statuses, the year summary or form 7H values

The account file SHALL hold:
- the user's name, email address, language and appearance
- the date the account was created
- the version of the terms of use the user accepted and the date, or empty when none was accepted

A file of the user's devices with push reminders on (`ilmoituslaitteet.csv` in Finnish) SHALL list each device with the date it was turned on and its push service's host name, and SHALL NOT hold the subscription's address or keys. It SHALL be in the export with only its header when the user has none.

A file of the user's own changes (`muutokset.csv` in Finnish, "Recording a flat's changes") SHALL list each change the user made that is still kept, in the flats the user has access to or formerly did, with the time in Finland as `YYYY-MM-DD HH:MM`, the flat's address and the kind of change in the user's language. It SHALL NOT hold other people's changes. It SHALL be in the export with only its header when the user has none.

#### Scenario: An archived flat is included
- **WHEN** `Annika` has archived `Koivupolku 7 A 4` and downloads her data
- **THEN** `asunnot.csv` has `Koivupolku 7 A 4` marked as archived, with its data in the other files

#### Scenario: Another user's flat is not included
- **WHEN** `Annika` downloads her data, and `Pekka` owns `Rantatie 15 C 21`, which is not shared with her
- **THEN** no file in the ZIP mentions `Rantatie 15 C 21`

#### Scenario: Co-owners appear by name only
- **WHEN** `Annika` and `Jussi` own `Kuusikuja 3 B 12` with 50 % each from 2025-03-01, and `Annika` downloads her data
- **THEN** `omistus.csv` has rows for `Annika` and `Jussi` with `50` and `2025-03-01`, and no file holds Jussi's email address

#### Scenario: A former owner's flat gives only their own periods
- **WHEN** `Annika` owned `Mäntytie 2 C 31` with 100 % from 2024-01-01 to 2025-06-30, has no access to it now, and downloads her data
- **THEN** `asunnot.csv` lists `Mäntytie 2 C 31` as formerly owned with its address only, without its room count, floor area or housing company details, `omistus.csv` has only her period, and no entry, tenancy or document of the flat is in the ZIP

#### Scenario: All years of entries
- **WHEN** `Annika` has entries on 2024-12-31 and 2026-01-01 for `Kuusikuja 3 B 12` and downloads her data
- **THEN** `kirjaukset.csv` has both entries

#### Scenario: The accepted terms are in the account file
- **WHEN** `Annika` accepted the terms version 1 on `2027-01-15` and downloads her data
- **THEN** the account file has the terms version `1` and the date `2027-01-15`

#### Scenario: One-off months are included
- **WHEN** `Annika`'s flat `Kuusikuja 3 B 12` has a one-off rent of 60000 cents for December 2026 in `Aino Koski`'s tenancy with the note `Remontti`, and a one-off maintenance charge of 0 cents for March 2026, and she downloads her data
- **THEN** `poikkeavat-kuukaudet.csv` has a row for each: the flat, the rent of `Aino Koski`'s tenancy or the maintenance charge, the month `2026-12` or `2026-03`, the amount and the note

#### Scenario: One-off usage charges are included
- **WHEN** `Annika`'s flat has a one-off water usage charge of 1000 cents for March 2026 with the note `Hyvitys`, and she downloads her data
- **THEN** `poikkeavat-kuukaudet.csv` has a row with the flat, the water usage charge, the month `2026-03`, the amount and the note

#### Scenario: An improvement's deduction choice is included
- **WHEN** `Annika`'s flat `Kuusikuja 3 B 12` has an improvement of 840000 cents on 2026-03-12 with the acquisition cost choice and an insurance entry, and she downloads her data
- **THEN** the improvement's row in `kirjaukset.csv` has the deduction *Hankintamenoon*, and the insurance entry's row leaves it empty

#### Scenario: Devices with push reminders are listed
- **WHEN** `Annika` turned push reminders on on her phone on `2027-01-10`, its subscription on `fcm.googleapis.com`, and downloads her data
- **THEN** `ilmoituslaitteet.csv` has one row with `2027-01-10` and `fcm.googleapis.com`, and no file holds the subscription's address or keys

#### Scenario: The user's own changes are listed
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, Annika added an entry to it on `2027-01-15T12:30:00Z` and Jussi recorded a rent payment, and Annika downloads her data
- **THEN** `muutokset.csv` has one row with `2027-01-15 14:30`, `Kuusikuja 3 B 12` and *Kirjaus lisätty*, and no row for Jussi's payment

#### Scenario: A member's recording rights are in the export
- **WHEN** `Jussi` is a member of `Kuusikuja 3 B 12` with recording rights and downloads his data, with Finnish as his language
- **THEN** `asunnot.csv` has `Kuusikuja 3 B 12` with the role *Jäsen, saa kirjata*

#### Scenario: A tenancy's rent account and reference are included
- **WHEN** `Annika`'s flat `Kuusikuja 3 B 12` has `Aino Koski`'s tenancy with the account `FI2112345600000785` of `Annika Laine` and the reference `482039152`, and she downloads her data
- **THEN** the tenancy's row has `FI2112345600000785`, `Annika Laine` and `482039152`

#### Scenario: A rent account without Plus is left out
- **WHEN** the tenancy of `Kuusikuja 3 B 12` has a rent account and a reference, no one's Plus covers the flat any more, and `Annika` downloads her data
- **THEN** the tenancy's row has no account, holder or reference

#### Scenario: The building's contacts and notes are included
- **WHEN** `Kuusikuja 3 B 12` has the maintenance company `Tampereen Talohuolto` with the on-call number `0400 123 456` and the note `Vuoro lauantaisin klo 18` in *Sauna*, and `Annika` downloads her data
- **THEN** `talon-yhteystiedot.csv` has a row with the flat, *Huoltoyhtiö*, `Tampereen Talohuolto` and `0400 123 456`, and `talon-muistiinpanot.csv` a row with the flat, *Sauna* and `Vuoro lauantaisin klo 18`

#### Scenario: Every tenant is in the data export
- **WHEN** `Annika`'s flat `Kuusikuja 3 B 12` has a tenancy from `2025-03-01` with `Aino Koski`, phone `040 123 4567`, and `Mikko Lehtinen`, email `mikko@example.com`, and she downloads her data in Finnish
- **THEN** `vuokralaiset.csv` has a row for each with the flat, `2025-03-01`, their names and their own phone or email, and the tenancy's row in the tenancies' file has `Aino Koski ja Mikko Lehtinen`

### Requirement: Receipts and documents in the data export
Each receipt and each document of the exported flats SHALL be in the ZIP as its own file under a folder per flat: `kuitit/<street address>/<date> <file name>` and `dokumentit/<street address>/<date> <file name>` in Finnish (`kvitton` and `dokument` in Swedish, `receipts` and `documents` in English). Two files with the same path SHALL be told apart with ` (2)`, ` (3)` and so on. The entries and documents spreadsheets SHALL name each row's file by its path in the ZIP. The files SHALL be fetched through the same access check as when they are opened in the app. A file the server no longer serves, which it answers with 404 or 403, SHALL be left out and listed in the text file, the export SHALL still be saved, and the notice after saving SHALL say how many files are missing.

#### Scenario: A receipt is in the ZIP
- **WHEN** `Annika`'s expense of 186,00 € on 2026-02-01 for `Kuusikuja 3 B 12` has the receipt `vakuutus.pdf` and she downloads her data
- **THEN** the ZIP has `kuitit/Kuusikuja 3 B 12/2026-02-01 vakuutus.pdf` with the same bytes as the uploaded file, and that path is in the entry's row in `kirjaukset.csv`

#### Scenario: A document is in the ZIP
- **WHEN** `Kuusikuja 3 B 12` has the financial statement `Tilinpäätös 2025` dated 2026-04-28 from `tilinpaatos.pdf`, and `Annika` downloads her data
- **THEN** the ZIP has `dokumentit/Kuusikuja 3 B 12/2026-04-28 tilinpaatos.pdf`, and `dokumentit.csv` has its row with that path

#### Scenario: Two receipts with the same name on the same day
- **WHEN** two entries on 2026-02-01 for `Kuusikuja 3 B 12` both have a receipt named `kuitti.jpg`
- **THEN** the ZIP has `kuitit/Kuusikuja 3 B 12/2026-02-01 kuitti.jpg` and `kuitit/Kuusikuja 3 B 12/2026-02-01 kuitti (2).jpg`

#### Scenario: A file the server no longer has
- **WHEN** a receipt's file answers 404 during the export
- **THEN** the ZIP is saved without it, `lue-minut.txt` lists its path under the files that could not be included, and the notice says that 1 file is missing

### Requirement: The data export's spreadsheet format
The spreadsheets SHALL be in the user's language: the file names, the heading row and the texts of codes (categories, kinds, contract types, roles) as the app shows them. In Finnish and Swedish the columns SHALL be separated by `;` and amounts SHALL use a decimal comma; in English by `,` with a decimal point. Amounts SHALL be euros with two decimals and no thousands separator, dates SHALL be `YYYY-MM-DD`, and shares SHALL be percents. A field holding the separator, a double quote or a line break SHALL be quoted, with its quotes doubled. A text field starting with `=`, `+`, `-` or `@` SHALL get a leading `'`, so a spreadsheet program doesn't run it as a formula. The files SHALL be UTF-8 with a byte order mark, with CRLF line ends.

**No Playwright test:** the format is built by a pure function and checked byte by byte in Vitest; the browser tests of "Downloading one's data" read the Finnish files.

#### Scenario: A Finnish amount and date
- **WHEN** the entries file is written in Finnish for an expense of 123456 cents on 2026-03-05
- **THEN** its row has `2026-03-05` and `1234,56`, separated by `;`

#### Scenario: An English amount
- **WHEN** the same entry is written in English
- **THEN** its row has `2026-03-05` and `1234.56`, separated by `,`, and the category is Insurance

#### Scenario: A note with the separator and quotes
- **WHEN** an entry's note is `Lasku 12; "kiireellinen"` and the file is written in Finnish
- **THEN** the field is written as `"Lasku 12; ""kiireellinen"""`

#### Scenario: A note that looks like a formula
- **WHEN** an entry's note is `=HYPERLINK("x")`
- **THEN** the field starts with `'=HYPERLINK`

#### Scenario: The byte order mark
- **WHEN** any spreadsheet of the export is written
- **THEN** it starts with the bytes `EF BB BF` and its lines end with CRLF

### Requirement: A failed data export
If the connection is lost while the data or the files are being fetched, the export SHALL stop, save nothing, show an error that the connection was lost with the advice to try again, and enable _Lataa tiedot_ again. An unexpected failure, including a file request that the server answers with another error, SHALL stop the export, save nothing and show the general error.

#### Scenario: The connection is lost during the files
- **WHEN** `Annika` selects _Lataa tiedot_ and the request for a receipt fails because the connection is lost
- **THEN** no file is saved, the page shows that the connection was lost, and _Lataa tiedot_ can be selected again

#### Scenario: The server fails to give a file
- **WHEN** `Annika` selects _Lataa tiedot_ and the request for a receipt answers 500
- **THEN** no file is saved, the page shows the general error, and _Lataa tiedot_ can be selected again

### Requirement: The subscription in the data export
The account file ("What the data export contains") SHALL hold whether the user has Kotivalo Plus and since when, and for a user who has bought it the interval, the price, the date it started, and the date it renews or ends. It SHALL NOT hold the payment provider's customer or subscription id.

**No Playwright test:** the export's content is checked in Vitest, as in "What the data export contains".

#### Scenario: A paid subscription is in the account file
- **WHEN** Annika bought a year of Plus on `2027-01-10` and downloads her data
- **THEN** the account file has the yearly interval, `49,00`, the start `2027-01-10` and the renewal `2028-01-10`, and no file has an id of the payment provider

#### Scenario: A free user's account file
- **WHEN** Jussi, who has never had Plus, downloads his data
- **THEN** the account file says that he has no Plus, and the subscription's fields are empty

### Requirement: A contract not made in the data export
The tenancies file of the data export (`vuokrasuhteet.csv` in Finnish) ("What the data export contains") SHALL leave the *Sopimus tehty* column empty for a tenancy whose contract isn't made ("Marking a tenancy's contract made"), and SHALL give the date for every other tenancy. Every tenancy made in Kotivalo has the date once its contract is made, so an empty cell means that it isn't made yet.

**No Playwright test:** the export's content is checked in Vitest, as in "What the data export contains".

#### Scenario: A contract not made has no date in the export
- **WHEN** `Annika`'s flat `Koivupolku 7 A 4` has `Sara Niemi`'s tenancy with its contract not made, and `Kuusikuja 3 B 12` has `Aino Koski`'s with the contract made `2025-02-12`, and she downloads her data
- **THEN** `vuokrasuhteet.csv`'s row of `Sara Niemi` has an empty *Sopimus tehty*, and `Aino Koski`'s has `2025-02-12`

### Requirement: Rent increase terms in the data export
The tenancies file of the data export (`vuokrasuhteet.csv` in Finnish) ("What the data export contains") SHALL have each tenancy's rent increase terms ("A tenancy's rent increase terms") in columns of their own: the review month, the first year, the method in the user's language, the percentage, the reference month, the point figure and the reference rent, each empty when the tenancy has no terms or its method has no such value. The rents file (`vuokrat.csv`) SHALL have the index month and the point figure that a rent's increase used ("The index figure an increase used"), empty for a rent that stores none.

**No Playwright test:** the export's content is checked in Vitest, as in "What the data export contains".

#### Scenario: Index terms in the export
- **WHEN** `Annika`'s `Kuusikuja 3 B 12` has `Aino Koski`'s tenancy with the terms review month 1, first year 2028 and the index with the reference month `2023-12`, the figure 2316 and the reference rent 90000 cents, and she downloads her data
- **THEN** `vuokrasuhteet.csv`'s row of `Aino Koski` has `1`, `2028`, *Indeksi*, an empty percentage, `2023-12`, `2316` and `900,00`

#### Scenario: A tenancy without terms in the export
- **WHEN** `Pekka Virtanen`'s tenancy has no rent increase terms, and `Annika` downloads her data
- **THEN** his row's increase columns are empty

#### Scenario: A rent's index figure in the export
- **WHEN** `Aino Koski`'s rent from `2027-01-01` stores the index month `2026-11-01` and the figure 2409, and `Annika` downloads her data
- **THEN** `vuokrat.csv`'s row of that rent has `2026-11` and `2409`, and the rows of her earlier rents have them empty

### Requirement: What is new in the data export
The account file of the data export ("What the data export contains") SHALL have the id of the newest entry of what is new that the user has seen, and SHALL leave it empty for a user who has seen none.

**No Playwright test:** the export's content is checked in Vitest, as in "What the data export contains".

#### Scenario: The seen entry in the export
- **WHEN** Annika has seen the entry `rent-increase` as the newest and downloads her data
- **THEN** the account file has `rent-increase` as the newest entry of what is new she has seen

