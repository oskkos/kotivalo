## MODIFIED Requirements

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
