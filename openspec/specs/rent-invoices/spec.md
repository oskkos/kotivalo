# rent-invoices Specification

## Purpose
A tenancy's rent account and reference number, and the rent invoice and payment schedule drawn from them as PDFs, so that a landlord can give the tenant one and recognise the payment by its reference. A Kotivalo Plus feature.
## Requirements
### Requirement: Setting a tenancy's rent account
An owner of a flat SHALL be able to set the account a tenancy's rent is paid to: a Finnish IBAN and the account holder's name (*Saaja*). Each tenancy SHALL keep its own account, and changing it SHALL NOT change another tenancy's. The IBAN SHALL be accepted with or without spaces and in either case, and stored as `FI` and 16 digits without spaces. An IBAN that is not 18 characters starting with `FI`, or whose check digits don't pass the mod 97 check, SHALL be refused with the reason `iban_invalid` under the field; an empty holder's name with `account_holder_required`. The holder's name SHALL be at most 70 characters.

When the tenancy has no account yet, the form SHALL start from the account and holder of the flat's latest other tenancy that has one, and be empty when none has.

The account SHALL NOT be removed once set, only changed. Members, with or without recording rights, SHALL NOT be able to set it, and the server SHALL refuse it from them. Setting it on a flat no one's Plus covers SHALL be refused ("Rent invoices come with Kotivalo Plus"). A saved account SHALL be logged as `tenancy.rent_account_set` with the tenancy's id and recorded in the flat's change history, through the one helper of "Recording a flat's changes".

#### Scenario: Setting the account
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, and on `Aino Koski`'s Tenancy page she selects *Lisää saajan tili*, enters `fi21 1234 5600 0007 85` and `Annika Laine` and saves
- **THEN** the tenancy's account is `FI2112345600000785`, the card shows `FI21 1234 5600 0007 85` and `Annika Laine`, and `tenancy.rent_account_set` is logged with the tenancy's id and without the account number

#### Scenario: A mistyped IBAN is refused
- **WHEN** Annika enters `FI21 1234 5600 0007 86` as the account
- **THEN** the field shows the reason `iban_invalid`, and nothing is saved

#### Scenario: A foreign IBAN is refused
- **WHEN** Annika enters `SE45 5000 0000 0583 9825 7466` as the account
- **THEN** the field shows the reason `iban_invalid`, and nothing is saved

#### Scenario: A new tenancy starts from the flat's latest account
- **WHEN** `Pekka Virtanen`'s ended tenancy of `Kuusikuja 3 B 12` has the account `FI2112345600000785` of `Annika Laine`, `Aino Koski`'s tenancy has none, and Annika selects *Lisää saajan tili* on it
- **THEN** the form shows `FI21 1234 5600 0007 85` and `Annika Laine`, and nothing is stored until she saves

#### Scenario: Changing the account keeps the other tenancy's
- **WHEN** `Pekka Virtanen`'s ended tenancy and `Aino Koski`'s tenancy both have the account `FI2112345600000785`, and Annika changes `Aino Koski`'s to `FI4950009420028730`
- **THEN** `Pekka Virtanen`'s tenancy still has `FI2112345600000785`

#### Scenario: A member can't set the account
- **WHEN** Jussi, a member of `Kuusikuja 3 B 12` with recording rights, opens `Aino Koski`'s Tenancy page, and sets the account through the server
- **THEN** the card offers him no *Lisää saajan tili* or *Muokkaa*, and the server refuses the change

### Requirement: A tenancy's reference number
A tenancy SHALL get a reference number (*viitenumero*) when its rent account is first saved ("Setting a tenancy's rent account"), in the same save. The reference SHALL be a Finnish creditor reference: a base of 8 random digits, the first not zero, followed by its check digit, computed by multiplying the base's digits from the right by 7, 3 and 1 in turn and taking the difference of the sum from the next multiple of ten (0 when the sum is a multiple of ten). It SHALL be unique across Kotivalo; when the random base is already in use, another SHALL be drawn. It SHALL NOT change afterwards, also when the account changes, and SHALL be kept with the tenancy.

The reference SHALL be shown in groups of five digits from the right, and its international form (RF, ISO 11649) next to it: `RF`, two check digits and the reference, in groups of four characters. The RF form SHALL be computed, not stored. Both SHALL be copyable with one button each.

**No Playwright test:** drawing the random digits and their uniqueness can't be controlled from a browser; the card's display of a stored reference is tested with "The rent invoice card on the tenancy page".

#### Scenario: The check digit
- **WHEN** the random base is `48203915`
- **THEN** the reference is `482039152`, shown as `4820 39152`, and its RF form is `RF59 4820 3915 2`

#### Scenario: A check digit of zero
- **WHEN** the random base is `12345678`
- **THEN** the reference is `123456780` and its RF form `RF67 1234 5678 0`

#### Scenario: A reference in use is drawn again
- **WHEN** `482039152` is already `Aino Koski`'s reference, and the first base drawn for `Mikko Lehtinen`'s tenancy is `48203915`
- **THEN** `Mikko Lehtinen`'s tenancy gets a reference made from another base, and saving the account succeeds

#### Scenario: The reference stays when the account changes
- **WHEN** `Aino Koski`'s reference is `482039152`, and Annika changes the tenancy's account
- **THEN** the reference is still `482039152`

### Requirement: The rent invoice card on the tenancy page
On a flat that someone's Plus covers, the Tenancy page ("The tenancy page") SHALL show a card *Vuokralasku* for the current tenancy, below the fees card. With an account set, the card SHALL show the holder's name, the IBAN in groups of four, the reference and its RF form ("A tenancy's reference number"); to owners *Muokkaa*, which opens the account form; and to owners and members with recording rights *Lataa lasku* ("Downloading a month's rent invoice"). Without an account, the card SHALL say that the invoice needs the account the rent is paid to, show owners *Lisää saajan tili*, and show the others that an owner sets it. Members without recording rights SHALL see the account and the reference, and no buttons.

When the flat has no current tenancy, the card SHALL NOT be shown.

#### Scenario: The card with an account
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, `Aino Koski`'s tenancy has the account `FI2112345600000785` of `Annika Laine` and the reference `482039152`, and Annika opens its Tenancy page
- **THEN** the card *Vuokralasku* shows `Annika Laine`, `FI21 1234 5600 0007 85`, `4820 39152`, `RF59 4820 3915 2`, *Muokkaa* and *Lataa lasku*

#### Scenario: The card without an account
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, `Aino Koski`'s tenancy has no account, and Annika opens its Tenancy page
- **THEN** the card says the invoice needs the account the rent is paid to, and shows *Lisää saajan tili* and no *Lataa lasku*

#### Scenario: A member with recording rights downloads but doesn't edit
- **WHEN** Jussi, a member of `Kuusikuja 3 B 12` with recording rights, opens `Aino Koski`'s Tenancy page, whose tenancy has an account
- **THEN** the card shows the account and the reference, *Lataa lasku*, and no *Muokkaa*

#### Scenario: A member without recording rights only sees
- **WHEN** Jussi, a member of `Kuusikuja 3 B 12` without recording rights, opens `Aino Koski`'s Tenancy page, whose tenancy has an account
- **THEN** the card shows the account and the reference, and neither *Muokkaa* nor *Lataa lasku*

#### Scenario: A vacant flat has no card
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, its only tenancy ended on `2026-12-31`, and today is `2027-01-10`
- **THEN** the Tenancy page shows no card *Vuokralasku*

### Requirement: Rent invoices come with Kotivalo Plus
The rent account, the reference and the PDFs SHALL be available only on a flat that someone's Plus covers ("Flats covered by Plus"), for everyone with access to it as "The rent invoice card on the tenancy page" allows. On any other flat with a current tenancy, the Tenancy page SHALL show in place of the card *Vuokralasku* a card saying, on a line with the Plus mark, that the reference number and the rent invoice come with Kotivalo Plus, without the account or the reference, also when the tenancy has them from a time Plus covered the flat. The server SHALL refuse setting the account and SHALL NOT give an invoice's or a schedule's data for such a flat, and SHALL NOT give a reference there. Nothing stored SHALL be deleted when Plus ends, and the account and the reference SHALL show again when Plus covers the flat again.

#### Scenario: A free user sees the Plus card
- **WHEN** Pekka, without Plus, owns `Rantatie 15 C 21`, which no one's Plus covers, where `Liisa Niemi` lives, and opens its Tenancy page
- **THEN** the page shows the card with the Plus mark saying that the reference number and the rent invoice come with Kotivalo Plus, and no account, reference or button

#### Scenario: A co-owner's Plus opens the card
- **WHEN** Annika's Plus covers `Kuusikuja 3 B 12`, which she owns with Jussi, and Jussi, without Plus, opens `Aino Koski`'s Tenancy page
- **THEN** Jussi sees the card *Vuokralasku* with its buttons for an owner

#### Scenario: The server refuses a flat without Plus
- **WHEN** Pekka sets the account of `Liisa Niemi`'s tenancy or asks for its invoice data through the server, and no one's Plus covers `Rantatie 15 C 21`
- **THEN** the server refuses both, stores nothing and gives no reference

#### Scenario: The account returns with Plus
- **WHEN** `Aino Koski`'s tenancy got the account and the reference `482039152` while Annika's Plus covered `Kuusikuja 3 B 12`, her Plus ends, and later she gets Plus again
- **THEN** while she has no Plus the Tenancy page shows the Plus card without the reference, and with Plus again the card *Vuokralasku* shows `4820 39152`

### Requirement: Downloading a month's rent invoice
*Lataa lasku* SHALL open a dialog with the choice between *Vuokralasku* (one month) and *Maksuaikataulu* ("Downloading a payment schedule"), the month, the language ("The language of a rent invoice") and *Lataa PDF*. The months offered SHALL be the current tenancy's months that have an expected rent, from the tenancy's start up to twelve months after the current month, and no later than its end. The month SHALL default to the first month whose due date is today or later. The PDF SHALL be drawn in the browser from data the server gives only to owners and members with recording rights of a flat Plus covers, and SHALL NOT be stored. A failure SHALL show an alert in the dialog, with the reason `network` when the connection failed and `unexpected` otherwise, and SHALL be logged without names or amounts.

#### Scenario: The default month
- **WHEN** today is `2027-01-10`, `Aino Koski`'s due day is 5, and Annika opens *Lataa lasku*
- **THEN** the dialog shows *Vuokralasku* with February 2027 chosen

#### Scenario: The due date today is still this month
- **WHEN** today is `2027-01-05`, `Aino Koski`'s due day is 5, and Annika opens *Lataa lasku*
- **THEN** January 2027 is chosen

#### Scenario: The months end with a fixed term
- **WHEN** today is `2027-01-10`, and `Mikko Lehtinen`'s fixed-term tenancy runs from `2026-09-01` to `2027-05-31`
- **THEN** the months offered are September 2026 to May 2027

#### Scenario: Downloading the invoice
- **WHEN** Annika chooses February 2027 and selects *Lataa PDF*
- **THEN** a PDF named `vuokralasku-2027-02-kuusikuja-3-b-12.pdf` is downloaded

#### Scenario: A failed download
- **WHEN** the connection fails while Annika downloads the invoice
- **THEN** the dialog shows the alert of the reason `network`, and stays open

### Requirement: What a rent invoice shows
A month's rent invoice SHALL show on one A4 page:
- the title *Vuokralasku* with the month, and the date it was made
- the payee: the account holder's name and the IBAN in groups of four
- the payer: the tenant's name and the flat's address (street address, postcode and city)
- the due date: the tenancy's due day in that month, but not before the tenancy's start
- the month's expected rent and its parts as on the Tenancy page: the rent (a one-off rent without its note), and each tenant fee in effect by its kind or description, a per-occupant fee with its amount per occupant and the occupants; each part in proportion to the days the tenancy runs in a month it starts or ends
- the total to pay
- the reference and its RF form, and a line asking to pay with the reference
- the virtual barcode and the bank barcode ("The virtual barcode and the bank barcode on a rent invoice")
- the Kotivalo logo, as on the year summary's PDF

**No Playwright test:** the PDF's content is drawn in the browser and read only through its document model; Vitest tests the model, and Playwright tests the download in "Downloading a month's rent invoice".

#### Scenario: The month's parts and total
- **WHEN** `Aino Koski`'s rent for February 2027 is 89000 cents, she has two occupants, a water fee of 2200 cents per occupant and a parking fee of 1500 cents, and the invoice for February 2027 is made
- **THEN** it shows *Vuokra* `890,00 €`, *Vesimaksu* `44,00 €` with `22,00 € × 2`, *Autopaikka* `15,00 €`, the total `949,00 €` and the due date `5.2.2027`

#### Scenario: A one-off rent shows without its note
- **WHEN** February 2027 has the one-off rent 60000 cents with the note `Remontti`
- **THEN** the invoice shows *Vuokra* `600,00 €` and doesn't show `Remontti`

#### Scenario: The first month in proportion
- **WHEN** `Sari Mäki`'s tenancy starts on `2027-03-16` with the rent 93000 cents and the due day 5, and the invoice for March 2027 is made
- **THEN** it shows *Vuokra* `480,00 €` for the 16 days of 31, and the due date `16.3.2027`

#### Scenario: The payer and the payee
- **WHEN** the invoice of `Aino Koski`'s tenancy at `Kuusikuja 3 B 12, 00100 Helsinki` is made, with the account of `Annika Laine`
- **THEN** the payer is `Aino Koski`, `Kuusikuja 3 B 12` and `00100 Helsinki`, and the payee `Annika Laine` with `FI21 1234 5600 0007 85`

#### Scenario: The invoice carries the Kotivalo logo
- **WHEN** the invoice of `Aino Koski`'s tenancy for February 2027 is made
- **THEN** it has the Kotivalo logo

### Requirement: The virtual barcode and the bank barcode on a rent invoice
A month's rent invoice SHALL show the virtual barcode (*virtuaaliviivakoodi*) of version 4: `4`, the IBAN's 16 digits, the euros as 6 digits, the cents as 2 digits, `000`, the reference right-aligned in 20 digits with leading zeros, and the due date as `YYMMDD`, 54 digits in all. Under it, the invoice SHALL draw the same 54 digits as a Code 128 barcode in its number set C: the start character C, 27 pairs of digits, the check character and the stop character, with quiet zones on both sides.

When the total is zero or more than 999 999,99 €, the invoice SHALL show neither, and the reference and the account are enough to pay.

**No Playwright test:** the barcode is drawn into the PDF in the browser; its digits and its bars are pure functions tested with Vitest.

#### Scenario: The virtual barcode's digits
- **WHEN** the account is `FI2112345600000785`, the total 94900 cents, the reference `482039152` and the due date `2027-02-05`
- **THEN** the virtual barcode is `421123456000007850009490000000000000000482039152270205`

#### Scenario: The bank barcode encodes the same digits
- **WHEN** the virtual barcode is `421123456000007850009490000000000000000482039152270205`
- **THEN** the Code 128 barcode starts with the start character C, encodes `42`, `11`, `23` and so on to `05`, and ends with the check character computed from them and the stop character

#### Scenario: A zero total has no barcode
- **WHEN** the month's expected rent is 0 cents
- **THEN** the invoice shows the account and the reference, and no virtual barcode or bank barcode

### Requirement: Downloading a payment schedule
Choosing *Maksuaikataulu* in the dialog ("Downloading a month's rent invoice") SHALL offer the first and the last month of the period, from the same months as the invoice, at most twelve months; the period SHALL default to the default month and the eleven months after it, cut at the tenancy's end. The schedule SHALL show on A4: the Kotivalo logo, the title *Maksuaikataulu* with the period, the date it was made, the payee and the IBAN, the payer and the flat's address, the reference and its RF form, and a row per month with an expected rent: the month, its due date and its total, computed as on the invoice ("What a rent invoice shows"). It SHALL show no barcodes. A last month before the first SHALL be refused in the dialog, and so SHALL a period longer than twelve months.

#### Scenario: A year's schedule
- **WHEN** today is `2027-01-10`, `Aino Koski`'s open-ended tenancy has the due day 5 and the rent 89000 cents, the rent changes to 92000 cents from `2027-06-01`, and Annika downloads *Maksuaikataulu* with the default period
- **THEN** the schedule covers February 2027 to January 2028 with twelve rows, `890,00 €` due `5.2.2027` to `5.5.2027` and `920,00 €` from `5.6.2027`, and the file is `maksuaikataulu-2027-02-2028-01-kuusikuja-3-b-12.pdf`

#### Scenario: The schedule ends with the tenancy
- **WHEN** today is `2027-01-10`, and `Mikko Lehtinen`'s fixed-term tenancy ends on `2027-05-31`
- **THEN** the default period is February 2027 to May 2027

#### Scenario: A reversed period is refused
- **WHEN** Annika chooses May 2027 as the first month and March 2027 as the last
- **THEN** the dialog says the last month can't be before the first, and nothing is downloaded

#### Scenario: A period longer than twelve months is refused
- **WHEN** Annika chooses February 2027 as the first month and February 2028 as the last
- **THEN** the dialog says a payment schedule can have at most 12 months, and nothing is downloaded

### Requirement: The language of a rent invoice
The download dialog SHALL let the user choose the PDF's language, Finnish, Swedish or English, defaulting to the user's own language. All the PDF's text, its dates, amounts and file name SHALL be in the chosen language, formatted as that language is used in Finland, whatever language the app is in.

#### Scenario: A Swedish invoice from the Finnish app
- **WHEN** Annika uses the app in Finnish, chooses *Svenska* in the dialog and downloads the invoice for February 2027 of `Aino Koski`'s tenancy
- **THEN** the PDF's title is *Hyresfaktura* with *februari 2027*, the total `949,00 €`, and the file is `hyresfaktura-2027-02-kuusikuja-3-b-12.pdf`

#### Scenario: The language defaults to the user's own
- **WHEN** Annika uses the app in English and opens *Lataa lasku*
- **THEN** the dialog has English chosen

