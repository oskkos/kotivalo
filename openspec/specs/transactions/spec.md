# transactions Specification

## Purpose
A flat's logged income and expenses with an optional receipt (photo or PDF): the category that decides the form 7H row and deductibility, an improvement's deduction choice (the ten-year deduction or the acquisition cost), the Entries page opened from the flat details page, details with the receipt full screen, editing and deleting (owners only), receipts served after an access check, and the new entry form opened from the bottom bar. Rent and the monthly charges are periods (recurring-amounts, tenancies), not entries; the storage quota is in plus, and the entries' form 7H rows in year-summary.
## Requirements
### Requirement: Logging an entry
An owner of a flat SHALL be able to log an entry for it: an income or an expense, with an amount, a category of that type, a date and an optional note. The amount SHALL be from 0,01 to 99 999,99 € with at most two decimals, and SHALL be stored as positive cents; the type tells income from expense. The date SHALL NOT be in the future and SHALL NOT be before the start of the flat's first ownership period. The note SHALL be at most 200 characters (`transaction_note_too_long`). The entry SHALL record the user who logged it. Opened from a flat's Entries page, the form SHALL be for that flat and SHALL NOT ask for it. A member SHALL NOT be able to log entries.

#### Scenario: Logging an annual repair
- **WHEN** Annika, owner of `Kuusikuja 3 B 12`, opens New entry on its Entries page and saves an expense of `145,50` in Annual repairs on `12.11.2026` with the note `Putkimies, keittiön hana`
- **THEN** the flat has an expense of 14550 cents in `annual_repair` on `2026-11-12`, logged by Annika, and the Entries page lists it under November 2026

#### Scenario: An invalid amount is refused
- **WHEN** an owner enters `0`, `-5`, `100000` or `12,345` as the amount
- **THEN** it is refused with the reason `transaction_amount_invalid`, and nothing is stored

#### Scenario: A future date is refused
- **WHEN** today is `2026-11-21` and an owner logs an entry on `2026-11-22`
- **THEN** it is refused with the reason `transaction_date_in_future`, and nothing is stored

#### Scenario: A date before the ownership is refused
- **WHEN** the flat's first ownership period starts on `2025-03-01` and an owner logs an entry on `2025-02-28`
- **THEN** it is refused with the reason `transaction_date_before_ownership`, and nothing is stored

#### Scenario: A member can't log an entry
- **WHEN** Jussi, a member of the flat, sends a new entry for it to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing is stored

### Requirement: Entry categories
Each entry SHALL have one category from its type's list (design.md, "Categories"). Each category SHALL tell the form 7H row the entry goes to and whether it is taxable income or a deductible expense, and the form SHALL show this with a short hint for the chosen category. An improvement (perusparannus) SHALL be an expense category whose amount fills no row in the year paid as such, because it is not deducted all at once: it is deducted in tenths over ten tax years from the year paid, or added to the flat's acquisition cost, as its deduction choice says ("Choosing how an improvement is deducted"). The form and the details SHALL say that it is not deducted all at once. Rent and the monthly maintenance and financing charges SHALL NOT be categories, because they are computed from their periods. A category of the other type SHALL be refused with the reason `transaction_category_invalid`.

#### Scenario: The chosen category shows its tax hint
- **WHEN** an owner chooses Expense and the category Annual repairs in the new entry form
- **THEN** the form shows that it is a deductible expense, with the hint for annual repairs

#### Scenario: An improvement is not deducted all at once
- **WHEN** an owner chooses Expense and the category Improvement in the new entry form
- **THEN** the form shows that it is not deducted all at once, and offers the deduction choice

#### Scenario: Rent is not a category
- **WHEN** an owner chooses Income in the new entry form
- **THEN** no category is rent, and the hint for other income says that rent is computed from the rent amount

#### Scenario: A category of the other type is refused
- **WHEN** an owner sends an income with the category `annual_repair` to the server
- **THEN** it is refused with the reason `transaction_category_invalid`, and nothing is stored

### Requirement: The entries page
Everyone with access to a flat SHALL be able to open its Entries page from the latest entries on the flat's details page ("The flat details page") and from its menu. The page SHALL show one year at a time, the current year first, with a choice of the current year and the years that have entries. For the chosen year it SHALL show the total income and the total expenses of its entries, and the entries grouped by month, newest first, each with its category, date, note, signed amount and whether it has a receipt. The page SHALL say that rent and the monthly charges are computed from their amounts and are not logged. Owners SHALL see a New entry button; members SHALL NOT.

#### Scenario: Opening the entries page from the details page
- **WHEN** Annika, owner of `Kuusikuja 3 B 12`, opens its details page and chooses "Kaikki" next to its latest entries
- **THEN** the Entries page of `Kuusikuja 3 B 12` opens

#### Scenario: Entries are grouped by month, newest first
- **WHEN** today is `2026-11-21` and the flat has an expense of 14550 cents on `2026-11-12`, an income of 4000 cents on `2026-11-03` and an expense of 18600 cents on `2026-10-28`
- **THEN** the page shows 2026, income `+40,00 €` and expenses `−331,50 €`, with November 2026 listing the expense of 12.11. before the income of 3.11., and October 2026 listing the expense of 28.10.

#### Scenario: Choosing an earlier year
- **WHEN** today is `2026-11-21`, the flat has an expense of 21000 cents on `2025-12-09`, and the user chooses 2025
- **THEN** the page shows expenses `−210,00 €` and lists the expense under December 2025

#### Scenario: A flat without entries
- **WHEN** an owner opens the Entries page of a flat with no entries
- **THEN** the page says there are no entries for the current year and shows the New entry button

#### Scenario: A member sees the entries but can't add them
- **WHEN** Jussi, a member of the flat, opens its Entries page
- **THEN** he sees the entries and no New entry button

### Requirement: Entry details
Selecting an entry on the Entries page SHALL open its details: the signed amount, the note, the category, whether it is taxable income or a deductible expense, the flat, the date, the year and the form 7H row it goes to (for an improvement, its deduction choice: the ten tax years and row 2.5, or that it is added to the acquisition cost), who logged it and when ("You" for oneself), and its receipt or that it has none. Owners SHALL see an Edit button; members SHALL NOT.

#### Scenario: The details of an expense
- **WHEN** Annika opens the expense of 14550 cents in `annual_repair` on `2026-11-12` that she logged
- **THEN** the details show `−145,50 €`, Annual repairs, deductible, `12.11.2026`, the year summary row of 2026 for annual repairs, and that she logged it

#### Scenario: An entry logged by a co-owner
- **WHEN** Jussi logged an entry for `Kuusikuja 3 B 12` and Annika, its other owner, opens it
- **THEN** the details show that Jussi logged it

#### Scenario: The details of an improvement deducted in tenths
- **WHEN** Annika opens an improvement of 1200000 cents on `2026-04-02` with the ten-year deduction
- **THEN** the details show `−12 000,00 €`, Improvement, that it is deducted in tenths in the tax years 2026–2035 in row 2.5, and no row of 2026 for the whole amount

#### Scenario: The details of an improvement added to the acquisition cost
- **WHEN** Annika opens an improvement with the acquisition cost choice
- **THEN** the details show that it is added to the flat's acquisition cost and is not on form 7H

### Requirement: Attaching a receipt
An entry SHALL be able to have one receipt: a JPEG, PNG or WebP image or a PDF, of at most 10 MB. The form's receipt card SHALL be its first section after the choice of income or expense, before the amount, on a new entry and an edited one alike. It SHALL open the device's camera or files from one button. Images SHALL be resized in the browser before upload so that their long edge is at most 2000 px; PDFs SHALL be sent as they are. The receipt SHALL be sent with the entry when it is saved, and the server SHALL check its type from the file's first bytes and store it under a generated key. A file of another type SHALL be refused with the reason `receipt_unsupported_type`, and a file over 10 MB with `receipt_too_large`; nothing SHALL be stored then.

#### Scenario: Logging an expense with a receipt photo
- **WHEN** an owner attaches a 4000 × 3000 JPEG photo to a new expense and saves
- **THEN** the entry has a receipt that is an image with a long edge of at most 2000 px, and the Entries page shows the receipt icon on the entry

#### Scenario: A PDF receipt is stored as it is
- **WHEN** an owner attaches a 300 kB PDF to a new expense and saves
- **THEN** the entry's receipt is that PDF, byte for byte

#### Scenario: A file that isn't an image or a PDF is refused
- **WHEN** an owner sends an entry with a text file renamed `kuitti.jpg` as its receipt to the server
- **THEN** it is refused with the reason `receipt_unsupported_type`, and neither the entry nor a file is stored

#### Scenario: A file over 10 MB is refused
- **WHEN** an owner sends an entry with an 11 MB PDF as its receipt to the server
- **THEN** it is refused with the reason `receipt_too_large`, and neither the entry nor a file is stored

#### Scenario: The receipt card comes before the amount
- **WHEN** an owner opens the new entry form of a flat
- **THEN** the receipt card is below the choice of income or expense and above the amount

### Requirement: Viewing and downloading a receipt
Everyone with access to a flat SHALL be able to open and download the receipts of its entries. The receipt SHALL be served by the app only after checking that the user has access to the entry's flat, inline for viewing and as an attachment for downloading, under the file name it was uploaded with. An image receipt SHALL open full screen from the details page; a PDF SHALL open in the browser's own viewer. A user without access, or a visitor who is not signed in, SHALL get a not-found response.

#### Scenario: A member downloads a receipt
- **WHEN** Jussi, a member of the flat, selects Download on an entry's receipt `kuitti_hana.jpg`
- **THEN** he gets the file as an attachment named `kuitti_hana.jpg`

#### Scenario: A user without access can't open a receipt
- **WHEN** a signed-in user with no access to the flat requests the address of one of its receipts
- **THEN** the response is 404 and contains no file

#### Scenario: Opening a receipt full screen
- **WHEN** a user selects the receipt image on an entry's details page
- **THEN** the receipt opens full screen, with Close and Download

### Requirement: Editing an entry
An owner SHALL be able to edit any entry of the flat, including those logged by the other owners, with the same rules as logging one, and to remove its receipt or replace it with another. A removed or replaced receipt's file SHALL be deleted from storage. Editing an entry that no longer exists SHALL be refused with the reason `transaction_not_found`. A member SHALL NOT be able to edit.

#### Scenario: Correcting the amount
- **WHEN** Annika changes the amount of an expense from `145,50` to `154,50` and saves
- **THEN** the entry's amount is 15450 cents, and the rest of it is unchanged

#### Scenario: A co-owner edits an entry
- **WHEN** Jussi logged an entry for `Kuusikuja 3 B 12` and Annika, its other owner, changes its note
- **THEN** the note is changed, and the entry still shows that Jussi logged it

#### Scenario: Replacing the receipt deletes the old file
- **WHEN** an owner replaces an entry's receipt with another image and saves
- **THEN** the entry has the new receipt, and the old file is no longer in storage

#### Scenario: Removing the receipt
- **WHEN** an owner removes an entry's receipt and saves
- **THEN** the entry has no receipt, and the file is no longer in storage

#### Scenario: Editing a deleted entry is refused
- **WHEN** another owner has deleted an entry, and Annika saves her changes to it
- **THEN** it is refused with the reason `transaction_not_found`

#### Scenario: A member can't edit an entry
- **WHEN** Jussi, a member of the flat, sends a change to one of its entries to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing changes

### Requirement: Deleting an entry
An owner SHALL be able to delete an entry of the flat from its edit form, after a confirmation that names the entry and says that it and its receipt are deleted permanently. Deleting SHALL remove the entry and its receipt's file. A member SHALL NOT be able to delete.

#### Scenario: Deleting an entry with its receipt
- **WHEN** an owner deletes an expense that has a receipt and confirms
- **THEN** the entry is no longer on the Entries page, and its receipt file is no longer in storage

#### Scenario: Cancelling keeps the entry
- **WHEN** an owner selects Delete entry and then Cancel in the confirmation
- **THEN** the entry is unchanged

#### Scenario: A member can't delete an entry
- **WHEN** Jussi, a member of the flat, sends deleting one of its entries to the server
- **THEN** it is refused with the reason `sharing_owner_only`, and nothing changes

### Requirement: New entry from the bottom bar
The new entry form opened from the bottom bar (`/transactions/new`) SHALL ask for the flat, among the flats the user hasn't archived ("Archiving a flat") and can record on: the flats they own and can record on ("What a read-only flat allows"), and the flats they are a member of with recording rights that are open for recording ("Recording on a flat shared with a member"). With one such flat it SHALL be chosen already; with several, the flat last used for an entry on this device, or else the first by street address. Flats the user is a member of without recording rights SHALL NOT be listed, nor flats that are read-only for them.

A user who has no such flat SHALL see an explanation instead of the form:
- with no flats at all: an "Add flat" action
- with only shared flats: that entries are added by the owners and by members an owner has given recording rights; but when they have recording rights on a flat that is read-only for its owners ("Recording on a flat shared with a member"), that the flat is read-only for its owners on the free tier
- when every flat they own is archived: that their flats are archived and can be restored to the list from the flats list's archived flats, with a link to the flats list
- when every flat they own and haven't archived is read-only: that the free tier records on one flat, with a link to the flats list, where they choose the active flat when the choice is open ("Choosing the active flat")

#### Scenario: The only owned flat is chosen already
- **WHEN** Annika owns only `Koivupolku 7 A 4` and opens New entry from the bottom bar
- **THEN** the form shows `Koivupolku 7 A 4` as the flat

#### Scenario: Choosing among owned flats
- **WHEN** Annika has Plus, owns `Koivupolku 7 A 4` and `Kuusikuja 3 B 12` and is a member of `Hallilantie 12 B 8` without recording rights, and she opens the flat choice in the form
- **THEN** it lists `Koivupolku 7 A 4` and `Kuusikuja 3 B 12` and not `Hallilantie 12 B 8`

#### Scenario: A member's flat with recording rights is offered
- **WHEN** Jussi owns no flat and is a member of `Kuusikuja 3 B 12` with recording rights, which Annika's Plus covers, and he opens New entry from the bottom bar
- **THEN** the form shows `Kuusikuja 3 B 12` as the flat

#### Scenario: A user without flats is asked to add one
- **WHEN** a user with no flats opens New entry from the bottom bar and selects "Add flat"
- **THEN** the new flat form opens

#### Scenario: A member of shared flats only can't add entries
- **WHEN** Jussi is only a member of `Kuusikuja 3 B 12`, without recording rights, and opens New entry from the bottom bar
- **THEN** the page says that entries are added by the flat's owners and by members with recording rights, and shows no form

#### Scenario: A member whose flat is read-only for its owners is told why
- **WHEN** Jussi owns no flat and is a member of `Kuusikuja 3 B 12` with recording rights, the flat is read-only for Annika, its only owner, and he opens New entry from the bottom bar
- **THEN** the page says that the flat is read-only for its owners on the free tier, and shows no form

#### Scenario: An archived flat is not offered
- **WHEN** Annika has Plus, owns `Koivupolku 7 A 4` and `Kuusikuja 3 B 12`, has archived `Koivupolku 7 A 4`, and opens New entry from the bottom bar
- **THEN** the form shows `Kuusikuja 3 B 12` as the flat, with no choice of `Koivupolku 7 A 4`

#### Scenario: A read-only flat is not offered
- **WHEN** Annika, without Plus, has chosen `Kuusikuja 3 B 12`, `Koivupolku 7 A 4` is read-only for her, and she opens New entry from the bottom bar
- **THEN** the form shows `Kuusikuja 3 B 12` as the flat, with no choice of `Koivupolku 7 A 4`

#### Scenario: Every owned flat is read-only
- **WHEN** Annika, without Plus, has to choose the active flat and opens New entry from the bottom bar
- **THEN** the page says that the free tier records on one flat, links to the flats list, and shows no form

### Requirement: Choosing how an improvement is deducted
An improvement entry SHALL have a deduction choice: the ten-year deduction (*tasapoisto*), in which a tenth is deducted in row 2.5 in each of the ten tax years from the year paid ("Ten-year deduction of an improvement"), or the acquisition cost (*hankintameno*), in which it is added to the flat's acquisition cost and is on no form 7H row. The form SHALL show the choice only for the category Improvement, starting on the ten-year deduction for a new entry, with a hint that the ten-year deduction is made only at the owner's request, claimed every year from the year paid, that a tenth not claimed in some year goes to the acquisition cost, and that what is not deducted goes to the acquisition cost when the flat is sold or no longer let. Editing an entry SHALL be able to change the choice. An improvement without a choice SHALL be refused with the reason `transaction_improvement_deduction_invalid`; an entry of another category SHALL be stored without a choice, whatever is sent. The choice applies to every owner of the flat.

#### Scenario: A new improvement starts on the ten-year deduction
- **WHEN** Annika, owner of `Kuusikuja 3 B 12`, chooses Expense and the category Improvement in the new entry form
- **THEN** the form shows the deduction choice with the ten-year deduction chosen, and its hint

#### Scenario: Saving an improvement to the acquisition cost
- **WHEN** Annika saves an improvement of `8 400,00` on `12.3.2026` with the acquisition cost choice
- **THEN** the flat has an expense of 840000 cents in `improvement` with the deduction `acquisition_cost`

#### Scenario: Changing the choice
- **WHEN** Annika edits an improvement with the ten-year deduction and chooses the acquisition cost
- **THEN** the entry's deduction is `acquisition_cost`, and the rest of it is unchanged

#### Scenario: Another category stores no choice
- **WHEN** Annika changes an improvement with the ten-year deduction to the category Annual repairs and saves
- **THEN** the entry is in `annual_repair` without a deduction choice

#### Scenario: An improvement without a choice is refused
- **WHEN** an owner sends an improvement without a deduction choice to the server
- **THEN** it is refused with the reason `transaction_improvement_deduction_invalid`, and nothing is stored

### Requirement: The entries as a table on wide screens
In a window 1200 px or wider, the entries page ("The entries page") SHALL show the chosen year's entries in one table instead of the lists by month, newest first, with the date, the category, the note, who logged the entry ("You" for oneself), whether it has a receipt and the signed amount, and a last row with their sum. *Uusi kirjaus* SHALL be at the top beside the years, for those who can record on the flat, and not at the bottom of the page.

When the year has entries of more than one category, buttons above the table SHALL show the entries of one category: *Kaikki* and each category that has entries, each with their number. The sum in the last row SHALL be that of the entries shown; the year's income and expenses SHALL stay those of the whole year. The choice SHALL be in the URL, `?category=insurance`; a category without entries in the year SHALL show them all. In a narrower window the buttons SHALL NOT be shown and every entry SHALL be listed.

#### Scenario: The entries in a table
- **WHEN** Annika, owner of `Kuusikuja 3 B 12` with, in the chosen year, an annual repair of 14550 cents with the note `Putkimies` and a receipt and an insurance expense of 9800 cents without one, opens its entries page in a window of 1280 × 800 px
- **THEN** the table has a row for each with its date, category, note, "You", whether it has a receipt, `−145,50 €` and `−98,00 €`, the last row says `−243,50 €`, and the page does not scroll sideways

#### Scenario: Showing one category
- **WHEN** Annika selects *Vakuutus* above that table
- **THEN** the URL has `category=insurance`, the table has only the insurance expense, the last row says `−98,00 €`, and the year's expenses still say `−243,50 €`

#### Scenario: A phone lists every entry
- **WHEN** Annika opens the entries page with `category=insurance` in the URL in a window of 390 × 844 px
- **THEN** both entries are listed by month, and there are no category buttons and no table

### Requirement: An entry's details beside the entries on wide screens
In a window 1200 px or wider, an entry's details ("Entry details") SHALL open beside the table of its year's entries ("The entries as a table on wide screens"), at the entry's own address, with the entry's row marked as current and the chosen category kept. Selecting another row SHALL open that entry in the same place. Choosing a category the open entry is not in SHALL show the entries page of the same year with that category and no details; any other choice SHALL keep the entry open. An entry saved into another category than the chosen one SHALL open beside all the entries. The details SHALL have a close button, which returns to the entries page of the entry's year. In a narrower window the details SHALL be a page of their own, with a back button and without the table.

#### Scenario: Going through the entries one by one
- **WHEN** Annika opens the entries page of "The entries in a table" in a window of 1280 × 800 px, selects the annual repair and then the insurance expense
- **THEN** the details of the annual repair open on the right of the table with its row marked as current, then those of the insurance expense in the same place, the URL is that of the entry, and the browser's back button returns to the annual repair

#### Scenario: Choosing a category the open entry is not in
- **WHEN** Annika opens the insurance expense and selects *Vuosikorjaus* above the table
- **THEN** the entries page of the same year lists the annual repair and no details are open

#### Scenario: Closing the details
- **WHEN** Annika closes the details of the insurance expense
- **THEN** the entries page of the same year is shown with no details beside the table

#### Scenario: An entry's details on a phone
- **WHEN** Annika opens the address of the annual repair in a window of 390 × 844 px
- **THEN** the page shows its details and a back button, and no table

### Requirement: A PDF receipt on the page on wide screens
In a window 1200 px or wider, the details of an entry with a PDF receipt SHALL show the PDF in the browser's own viewer inside the page, with the button that opens it in a tab of its own, as a document's details do ("A document's file on the page on wide screens"). In a narrower window the PDF SHALL NOT be fetched before the user opens it.

#### Scenario: A PDF receipt beside the entries
- **WHEN** Annika opens an entry with a PDF receipt in a window of 1280 × 800 px
- **THEN** the entry's details show the receipt in a frame of its own, and the button that opens the PDF

### Requirement: The receipt beside the entry form on wide screens
In a window 1200 px or wider, the form for a new or an edited entry SHALL show the entry's receipt on the left of its fields once there is one: the file the user chose, or the stored receipt of an edited entry. An image SHALL open full screen, and a PDF SHALL be shown in the browser's own viewer inside the page with a button that opens it in a tab of its own. What the user has filled in SHALL stay when the receipt is chosen, changed or removed. Without a receipt, and in a narrower window, the form SHALL be one column without the picture.

#### Scenario: Checking an entry against its receipt
- **WHEN** Annika chooses a photo of a receipt in a new entry in a window of 1280 × 800 px
- **THEN** the photo is shown on the left of the fields, the amount she had typed is still there, and the page does not scroll sideways

#### Scenario: Removing the receipt from the form
- **WHEN** Annika removes the photo in that form
- **THEN** the picture disappears and the fields keep what she had typed

#### Scenario: The entry form on a phone
- **WHEN** Annika chooses a photo of a receipt in a new entry in a window of 390 × 844 px
- **THEN** the form shows the file's name and no picture

