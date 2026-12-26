# receipt-reading Specification

## Purpose
Reading a receipt or an invoice into a new expense with AI: what is filled in, what the user is told, and how the user turns it off.
## Requirements
### Requirement: Reading a receipt into the entry form
On a new expense for a flat Kotivalo Plus covers ("Receipt reading comes with Kotivalo Plus"), the receipt card ("Attaching a receipt") SHALL have the switch *Täytä tiedot tekoälyllä* ("Choosing whether receipts are read") and beside it an information button, *Näin kuitti luetaan*. The button SHALL open a dialog that says:
- AI reads the receipt and fills in the amount, the date, the category and the note, which are to be checked before saving
- the receipt is read by Mistral AI in the EU or the EEA, which doesn't keep it or use it to train AI
- at most 20 pages a day are read ("The daily AI allowance")
- with the switch off, the receipt is only attached, and the choice covers all the user's devices
- a link to the privacy notice

While the switch is on, choosing a photo or a PDF SHALL start reading it, after the image has been resized.

While the file is read:
- the card SHALL say that the receipt is being read, and show it with a light sweeping over the chosen file
- the fields the reading may fill in SHALL glow, except those the user has changed
- when the device asks for reduced motion, the light and the glow SHALL NOT move; the text and a small progress circle stay
- the form SHALL stay usable, and saving SHALL NOT wait for the reading

When the reading comes, the form SHALL fill in the amount, the category, the date and the note as "What a receipt reading fills in" says, but only where the user hasn't changed the field since the form opened. Each filled field SHALL be marked *Kuitista* until the user changes it, and the card SHALL say that the details were filled in from the receipt and are to be checked. A field the reading leaves empty SHALL keep its value.

Changing the entry's flat SHALL NOT drop a reading that has started or remove its marks, also when no Plus covers the new flat: what a receipt says doesn't depend on the flat, and its pages are already counted. The card SHALL go on saying how the reading went. The date is checked against the flat the reading started for, so a date before the new flat's ownership is filled in, and saving refuses it.

Removing or replacing the file SHALL drop the reading of the earlier file. A reading that comes after the entry was saved SHALL be dropped. A new income and an edited entry SHALL NOT be read. Choosing *Tulo* after a reading SHALL drop it and remove the marks; the amount, the date and the note SHALL keep their values.

#### Scenario: A photo fills in the entry
- **WHEN** Annika has Plus, opens New entry for `Koivupolku 7 A 4` on 2026-12-24 and chooses a photo of a receipt from `Rauta-Esimerkki Oy` dated 14.11.2026 of `64,15 €` for paint and a roller
- **THEN** the amount is `64,15`, the date `14.11.2026`, the category *Vuosikorjaus* and the note `Seinämaali ja maalitela · Rauta-Esimerkki Oy`, each marked *Kuitista*, and the card says that the details were filled in from the receipt and are to be checked

#### Scenario: The card tells what reading does
- **WHEN** Annika has Plus and opens New entry for `Koivupolku 7 A 4`
- **THEN** the receipt card has the switch *Täytä tiedot tekoälyllä*, on, and selecting *Näin kuitti luetaan* opens a dialog that says what is filled in, that Mistral AI reads the receipt in the EU or the EEA, and the limit of 20 pages a day, with a link to `/privacy`

#### Scenario: The reading is shown on the file and the fields
- **WHEN** Annika types `60,00` as the amount and chooses a photo
- **THEN** until the reading comes, the card says that the receipt is being read, and the file, the category, the date and the note are shown as being read but the amount is not

#### Scenario: Changing the flat while a receipt is read
- **WHEN** Annika opens New entry from the bottom bar, chooses a photo for `Koivupolku 7 A 4`, which her Plus covers, and changes the flat to `Kuusikuja 3 B 12`, which no Plus covers, before the reading comes
- **THEN** the form is filled in from the reading with the marks *Kuitista*, the card says that the details are to be checked, and the entry's flat is `Kuusikuja 3 B 12`

#### Scenario: A field the user typed in is kept
- **WHEN** Annika types `60,00` as the amount after choosing the photo and before its reading comes
- **THEN** the amount stays `60,00` without the mark, and the date, the category and the note are filled in from the reading

#### Scenario: Changing a filled field removes its mark
- **WHEN** the amount was filled in as `64,15` and Annika changes it to `64,00`
- **THEN** the amount has no *Kuitista* mark, and the other filled fields keep theirs

#### Scenario: Saving while the receipt is read
- **WHEN** Annika types `64,15`, chooses the photo and saves before its reading comes
- **THEN** the entry is saved with `64,15` and the receipt, and the reading changes nothing afterwards

#### Scenario: A replaced photo's reading is dropped
- **WHEN** Annika chooses a photo, replaces it with another before the first reading comes, and both readings come
- **THEN** only the second photo's reading fills in the form

#### Scenario: A co-owner's flat covered by another's Plus is read
- **WHEN** Jussi, without Plus, is a co-owner of `Kuusikuja 3 B 12`, which Annika's Plus covers, and chooses a photo of a receipt on its new expense
- **THEN** the form is filled in from the reading

#### Scenario: An income is not read
- **WHEN** Annika chooses *Tulo* on the new entry form and attaches a photo
- **THEN** nothing is read, and the card says nothing about filling in

#### Scenario: Choosing income removes the marks
- **WHEN** a photo's reading filled in the amount `64,15`, the date, the category and the note, and Annika chooses *Tulo*
- **THEN** no field has the *Kuitista* mark, and the amount, the date and the note keep their values

#### Scenario: Editing an entry doesn't read its new receipt
- **WHEN** Annika edits an expense and replaces its receipt with a photo
- **THEN** nothing is read, and the fields keep their values

### Requirement: Choosing whether receipts are read
A user SHALL be able to turn receipt reading off and on with the switch *Täytä tiedot tekoälyllä* on the receipt card. It SHALL be on until the user turns it off. The choice SHALL be stored on the user's account, so it holds on all their devices and for every flat, and it SHALL NOT affect the other users of a flat.

While it is off, choosing a file SHALL only attach it. The server SHALL refuse a reading of a user who has turned it off with the reason `reading_not_available`, send nothing to the provider and count nothing against the allowance.

Turning it off while a receipt is read SHALL drop the reading. Values already filled in SHALL stay with their marks. Turning it on with a file chosen that hasn't been read SHALL read it once the choice is stored. Choices made in quick succession SHALL be stored in the order they were made, so the last one stays.

When turning it off can't be stored, the form SHALL say so and stay off until it is closed. When turning it on can't be stored, the form SHALL say so and the switch SHALL go back to off, because the server would refuse a reading.

#### Scenario: Turning receipt reading off
- **WHEN** Annika has Plus, turns *Täytä tiedot tekoälyllä* off on a new expense and chooses a photo
- **THEN** the photo is attached, nothing is sent for reading and no field is filled in, and the switch is off when she opens the form again

#### Scenario: Turning receipt reading on reads the chosen file
- **WHEN** Annika's switch is off, she has chosen a photo, and she turns the switch on
- **THEN** the photo is read and the form is filled in from it

#### Scenario: Turning it off while a receipt is read
- **WHEN** Annika turns the switch off before the photo's reading comes
- **THEN** the reading fills in nothing, and the photo stays attached

#### Scenario: The server refuses a reading that was turned off
- **WHEN** Annika has turned receipt reading off and sends a reading of a photo to the server
- **THEN** it is refused with the reason `reading_not_available`, nothing is sent to the provider, and her allowance is not counted

#### Scenario: One user's choice doesn't affect another's
- **WHEN** Annika has turned receipt reading off, and Jussi, a co-owner of `Kuusikuja 3 B 12`, which her Plus covers, chooses a photo on its new expense
- **THEN** Jussi's form is filled in from the reading

#### Scenario: A choice that can't be stored holds on the form
- **WHEN** the connection is lost while Annika turns the switch off
- **THEN** the form says that the connection was lost, the switch is off, and choosing a photo sends nothing for reading

#### Scenario: Turning it on can't be stored
- **WHEN** Annika's switch is off, she has chosen a photo, and the connection is lost while she turns the switch on
- **THEN** the form says that the connection was lost, the switch goes back to off, and nothing is sent for reading

#### Scenario: Turning the switch on and off quickly
- **WHEN** Annika's switch is off, and she turns it on and at once off again
- **THEN** the choice stored on her account is off

### Requirement: What a receipt reading fills in
The reading SHALL tell the document's kind:
- a receipt: it shows that a purchase was paid, also an invoice marked as paid or a bank's page of a completed payment
- an invoice: it asks for a payment and doesn't show that it was paid
- a housing charge invoice: a housing company's invoice or notice of its charges ("A housing charge invoice on the entry form")
- something else, such as an offer or an order confirmation

What the form fills in SHALL depend on the kind:
- **A receipt:** the amount, the date it was paid, the category and the note.
- **An invoice:** the same without the date. A line under the date SHALL say that an invoice doesn't show the day it was paid, and that the entry's date is the day it was paid.
- **A housing charge invoice or something else:** nothing.

The values SHALL be checked as the form checks them, and one that fails SHALL be left empty without an error:
- the amount from 0,01 to 99 999,99 €, so a negative or zero amount is left empty
- a date neither in the future nor before the start of the flat's first ownership period
- one of the expense categories ("Entry categories")
- a note of at most 200 characters

The note SHALL be a short description of what was bought or done and the vendor, as `Suihkuletkun vaihto · LV-Huolto J.Kork`. The description SHALL be in the user's language, whatever the document's, and SHALL be asked for without people's names, addresses, amounts and dates, because everyone with access to the flat sees the note. A description of more than 80 characters SHALL be left out. With only one of the two, the note SHALL be that one.

At most the first four pages of a PDF SHALL be read ("Where AI processing happens"). A total that is on none of them SHALL be left empty, not replaced by a subtotal.

When a receipt or an invoice gives no category, the form SHALL keep its category unmarked, and a line under the categories SHALL say that the category couldn't be told from the receipt.

#### Scenario: An invoice gives no date
- **WHEN** Annika has Plus and, on 2026-12-24, attaches an invoice from `LV-Huolto J.Kork` dated 18.5.2026 and due 25.5.2026 of `121,36 €` for replacing a shower hose
- **THEN** the amount is `121,36`, the category *Vuosikorjaus* and the note `Suihkuletkun vaihto · LV-Huolto J.Kork`, each marked *Kuitista*, the date stays `24.12.2026` without the mark, and the line under the date says that an invoice doesn't show the day it was paid

#### Scenario: The description is in the user's language
- **WHEN** Annika uses the app in Swedish and attaches a Finnish receipt for wall paint
- **THEN** the description is asked for in Swedish

#### Scenario: A note without a description has the vendor
- **WHEN** a receipt's reading gives the vendor `Tokmanni` and a description of 95 characters
- **THEN** the note is `Tokmanni`

#### Scenario: A negative amount is left empty
- **WHEN** the reading of a bank's page of a completed payment gives the amount `-16,43` and the date 22.4.2020
- **THEN** the amount stays empty, and the date is filled in

#### Scenario: A future date is left out
- **WHEN** on 2026-12-24 a receipt's reading gives the date 10.1.2027
- **THEN** the date stays `24.12.2026` without the mark

#### Scenario: A date before the ownership is left out
- **WHEN** Annika's first ownership period of `Koivupolku 7 A 4` starts on 2025-01-01, and a receipt's reading gives the date 27.2.2024
- **THEN** the date keeps its value without the mark, and the amount and the category are filled in

#### Scenario: A receipt without a category keeps the form's category
- **WHEN** a receipt's reading gives the amount `11,08` and no category
- **THEN** the amount is filled in, the category stays *Vuosikorjaus* without the mark, and the line under the categories says that the category couldn't be told from the receipt

#### Scenario: An offer fills in nothing
- **WHEN** Annika attaches an offer for a bathroom renovation of `8 900,00 €`
- **THEN** no field is filled in, and the card says that the file doesn't look like a receipt or an invoice and that the details are filled in by hand

### Requirement: A housing charge invoice on the entry form
When the reading tells a housing charge invoice, the form SHALL fill in nothing. The card SHALL say that the charges are computed from the flat's charge amounts and are not recorded as expenses, and that the invoice can be added to the flat's documents, where Kotivalo Plus reads its charges ("Reading a charge invoice"). It SHALL have the link *Lisää asunnon dokumentteihin*, which opens the flat's new document page with the kind *Taloyhtiön paperi*, the category *Vastikeilmoitus tai -lasku* and the chosen file ("Adding a document"), so the file isn't chosen again. The file SHALL be read there when the page opens, if the switch is on ("Filling in a document from its paper"). The file SHALL stay attached, so the user may still save an entry of their own with it. When the new document page is reloaded, the file SHALL be chosen again there.

#### Scenario: A housing charge invoice is pointed to the documents
- **WHEN** Annika has Plus and attaches to a new expense on `Koivupolku 7 A 4` a photo of As Oy Koivupolku 7's invoice of the maintenance charge `228,00 €`, a water fee of `48,00 €` and the financing charge `93,10 €`
- **THEN** no field is filled in, the card says that charges are computed from the flat's charge amounts and are not recorded as expenses, and the photo stays attached

#### Scenario: The link opens a new document of the right kind
- **WHEN** the card shows a housing charge invoice of `Koivupolku 7 A 4` and Annika selects *Lisää asunnon dokumentteihin*
- **THEN** the new document page of `Koivupolku 7 A 4` opens with the kind *Taloyhtiön paperi* and the category *Vastikeilmoitus tai -lasku*

#### Scenario: The link brings the file along
- **WHEN** Annika chose the photo `vastikelasku.jpg` on a new expense, the card shows a housing charge invoice, and she selects *Lisää asunnon dokumentteihin*
- **THEN** the new document page shows `vastikelasku.jpg` as the file and reads it, the name and the date are filled in from it, and the saved document's card shows its charges

### Requirement: When a receipt can't be read
When a reading isn't made or gives nothing, the card SHALL say so in one line, together with the fact that the details are filled in by hand:
- the reading failed or the cap of all users is used up (`reading_unavailable`), or the connection was lost: the receipt couldn't be read right now
- the user's allowance is used up (`reading_limit_reached`): the day's receipt readings are used up, and when receipts can be read again, as today or tomorrow with the time in Finland
- the file is over 2 MB (2 097 152 bytes) after the image has been resized (`reading_file_too_large`): the file is too large to be read
- a receipt or an invoice gave no value that passed the checks: no details were found on it

The form SHALL then work as it does without a reading. The file SHALL stay attached, no field SHALL be marked invalid, and nothing SHALL stop saving.

#### Scenario: The provider fails
- **WHEN** Annika has Plus and attaches a photo whose reading fails with `reading_unavailable`
- **THEN** the card says that the receipt couldn't be read right now and that the details are filled in by hand, no field changes, and saving the entry with `64,15` works with the photo as its receipt

#### Scenario: Today's readings are used up
- **WHEN** Annika has read 20 images and attaches one more photo
- **THEN** the card says that the day's receipt readings are used up, when receipts can be read again, and that the details are filled in by hand, and the photo stays attached

#### Scenario: The time readings come back is told as today or tomorrow
- **WHEN** Annika's readings come back at 08:00 on 2027-01-05 in Finland, and a reading is refused at 15:00 on 2027-01-04 and another at 07:00 on 2027-01-05
- **THEN** the card says tomorrow at 8.00 after the first and today at 8.00 after the second

#### Scenario: A large PDF is attached without reading
- **WHEN** Annika has Plus and attaches a PDF of 3 MB to a new expense
- **THEN** the card says that the file is too large to be read and that the details are filled in by hand, nothing is sent for reading, and saving the entry stores the PDF as its receipt

#### Scenario: Nothing was found
- **WHEN** a receipt's reading gives no amount, no date and no category
- **THEN** the card says that no details were found on the receipt and that they are filled in by hand

#### Scenario: A lost connection is not an error
- **WHEN** the connection is lost while the receipt is read
- **THEN** the card says that the receipt couldn't be read right now, and the browser logs the failure at `warn` with `network: true`

### Requirement: Receipt reading comes with Kotivalo Plus
Receipt reading SHALL be offered only on a flat that someone's Plus covers ("Flats covered by Plus"), to everyone who may record entries on it ("What a read-only flat allows", "What a member with recording rights may do"). On any other flat, the receipt card of a new expense SHALL have a line with the Plus mark saying that Kotivalo Plus fills in the amount, the date and the category from the receipt, and choosing a file SHALL only attach it.

The server SHALL refuse a reading for a flat no Plus covers with the reason `reading_not_available`, and one for a flat the user may not record entries on as it refuses logging an entry there. Neither SHALL send anything or count against the allowance. Where `AI_PROVIDER` is `off`, the card SHALL say nothing about reading.

#### Scenario: A free user sees the Plus line
- **WHEN** Pekka, without Plus, owns `Rantatie 15 C 21`, which no one's Plus covers, opens a new expense and attaches a photo
- **THEN** the receipt card has a line with the Plus mark saying that Kotivalo Plus fills in the amount, the date and the category from the receipt, the photo is attached, and no field is filled in

#### Scenario: The server refuses a flat no Plus covers
- **WHEN** Pekka sends a reading of a photo for `Rantatie 15 C 21` to the server
- **THEN** it is refused with the reason `reading_not_available`, nothing is sent to the provider, and his allowance is not counted

#### Scenario: A member without recording rights is refused
- **WHEN** Jussi is a member of `Kuusikuja 3 B 12` without recording rights, which Annika's Plus covers, and sends a reading of a photo for it to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing is sent to the provider

#### Scenario: A file of the wrong type is refused before reading
- **WHEN** Annika sends a text file renamed `kuitti.jpg` for reading
- **THEN** it is refused with the reason `receipt_unsupported_type`, nothing is sent to the provider, and her allowance is not counted

#### Scenario: The server refuses a file too large to read
- **WHEN** Annika sends a PDF of 2 097 153 bytes for reading to the server
- **THEN** it is refused with the reason `reading_file_too_large`, nothing is sent to the provider, and her allowance is not counted

#### Scenario: Reading turned off says nothing
- **WHEN** `AI_PROVIDER` is `off` and Annika, who has Plus, opens a new expense
- **THEN** the receipt card says nothing about filling in from the receipt

