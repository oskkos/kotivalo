## MODIFIED Requirements
### Requirement: The breakdown of a form 7H row
Each row 2.1–2.5 on the form 7H page SHALL open and close its breakdown. The rows SHALL start closed. Opening a row SHALL NOT change any figure, and the row's copy button SHALL NOT open or close it.

**Parts and their items:** an open row SHALL list each of its parts ("Form 7H rows of the own share") under the part's name, with the items the part is counted from:
- **rent payments:** each payment paid in the year, with its payment date, the month it is for, the tenant and its amount. A payment of rent kept from a deposit is labelled _Vakuudesta_.
- **entries:** each entry dated in the year, with its date, its note (or its category without a note) and its amount.
- **charges and usage charges of the months** (maintenance charge, each financing charge, each usage charge): runs of consecutive months with the same monthly amount, each with its months, the monthly amount and the run's total. A month with a one-off charge ("A one-off charge for a month") or a one-off usage charge ("A one-off usage charge for a month") SHALL be a run of its own, marked *Poikkeava kuukausi* with its note, also when its amount equals a month next to it. A named financing charge or a usage charge with a description shows that name.
- **damage kept from a deposit:** each deposit return in the year with damage kept, with its return date, the tenant and the amount kept.
- **the improvements' tenths:** each improvement deducted in the year, with its payment date, its note (or its category without a note), its full amount and which of its ten tenths the year is (`3/10`). Under the items' total, a line SHALL show a tenth of it before the share.

The items SHALL be in full amounts, for the whole flat, oldest first. Under a part's items the breakdown SHALL show:
- their total
- the person's share
- the part's amount as the row shows it

When the share changed during the year, the items SHALL be grouped by share, each group with its total and share, and the part's amount shown once under them. The part's amount SHALL be the one counted in the row ("Shares on the cash basis"), so the breakdown never shows an amount that disagrees with the row. When the share is 10000 basis points all year, as for the whole flat, the share SHALL NOT be shown.

**Items left out:** an item dated on a day, or a month whose first day, the person's share was 0 SHALL NOT be listed. An improvement's tenth SHALL be grouped by its counted share ("Ten-year deduction of an improvement") and SHALL NOT be listed in a year its counted share is 0.

**Damage kept from a deposit:** the share line of the damage compensation part SHALL end in the compensation at the share, before the cap on the annual repairs. Under it the part SHALL show the row's amount when all of it is counted in the row; when it is over the annual repairs, how much of it is counted in the row and how much is on the Not on form 7H card; and with no annual repairs, that none of it is counted in the row and all of it is on that card.

**Links:** for a person with access to the flat, a rent payment SHALL link to its month's payments page and an entry to the entry's page. On a former owner's page ("A former owner's year summary") the items SHALL have no links. On that page an item SHALL NOT name a tenant whose tenancy ran on none of the days of the year on which the former owner had a share above 0 ("Tenants in a former owner's period"); the item is still listed.

**Where it is shown:** the breakdown SHALL be shown for the own share, another owner's figures and the whole flat. The year summary page's cards, the PDF and the Not on form 7H card SHALL NOT have one.

#### Scenario: A rent payment in row 2.1
- **WHEN** Annika owns 10000 basis points of `Kuusikuja 3 B 12` from `2026-01-01`, the tenant Aino Virtanen's rent of 89000 cents for `2026-01` is paid on `2026-02-03`, and Annika opens row 2.1 on the flat's form 7H page for 2026
- **THEN** the rent payments part lists the payment with `3.2.2026`, _Tammikuu_, Aino Virtanen and `890,00 €`, linking to the month's payments page, and no share is shown

#### Scenario: Rows start closed and copying keeps a row closed
- **WHEN** Annika opens the form 7H page and selects the copy button of row 2.1
- **THEN** every row is closed and row 2.1 stays closed

#### Scenario: Entries with their notes
- **WHEN** Annika owns 5000 basis points all of 2025, an annual repair entry of 134200 cents is dated `2025-04-10` with the note `Kylpyhuoneen silikonit`, and an insurance entry of 18600 cents is dated `2025-02-01` without a note
- **THEN** row 2.4 lists `10.4.2025`, `Kylpyhuoneen silikonit` and `1 342,00 €`, linking to the entry's page, with the total `1 342,00 €`, the share `50 %` and `671,00 €`; and row 2.5 lists the insurance entry with its category _Vakuutus_

#### Scenario: Charges as runs of months
- **WHEN** Annika owns 10000 basis points all of 2025, and the maintenance charge is 19617 cents a month from `2024-01-01` and 20000 cents from `2025-07-01`
- **THEN** the maintenance charge part of row 2.2 lists January to June 2025 at `196,17 €` a month, `1 177,02 €` in all, and July to December 2025 at `200,00 €` a month, `1 200,00 €` in all

#### Scenario: A share change during the year
- **WHEN** Annika owns 5000 basis points until `2025-06-30` and 3333 from `2025-07-01`, and the rent of 89000 cents is paid on the 3rd of each month of 2025
- **THEN** the rent payments part shows the payments of January to June with the total `5 340,00 €` and the share `50 %`, those of July to December with `5 340,00 €` and `33,33 %`, and under them `4 449,82 €`, row 2.1's amount

#### Scenario: The part's amount is not rounded item by item
- **WHEN** Annika owns 3333 basis points all of 2025, and twelve rent payments of 89000 cents are paid in 2025
- **THEN** the rent payments part shows the total `10 680,00 €`, the share `33,33 %` and `3 559,64 €`, row 2.1's amount

#### Scenario: Items without a share are left out
- **WHEN** Annika's share of `Rantatie 15 C 21` is 5000 basis points from `2025-07-01` and 0 before, and other expense entries are dated `2025-03-10` and `2025-08-10`
- **THEN** row 2.5 lists the entry of `2025-08-10` only

#### Scenario: Damage kept over the annual repairs
- **WHEN** Annika owns 10000 basis points, an annual repair of 15000 cents is dated in 2027, and a deposit return of Aino Virtanen's tenancy on `2027-03-01` keeps 20000 cents for damage
- **THEN** row 2.4 lists the return with `1.3.2027`, Aino Virtanen and `200,00 €`, and says that `150,00 €` of it is counted in the row and `50,00 €` is on the Not on form 7H card

#### Scenario: Damage kept with no annual repairs
- **WHEN** Annika owns 5000 basis points, no annual repair is dated in 2027, and a deposit return on `2027-03-01` keeps 20000 cents for damage
- **THEN** row 2.4 lists the return with the total `200,00 €`, the share `50 %` and `100,00 €`, and says that none of it is counted in the row and `100,00 €` is on the Not on form 7H card

#### Scenario: Rent kept from a deposit
- **WHEN** a deposit return keeps 89000 cents for the unpaid rent of `2027-01`, recorded as a payment on the return date
- **THEN** row 2.1 lists that payment labelled _Vakuudesta_

#### Scenario: The whole flat's breakdown
- **WHEN** Annika owns 5000 basis points and Jussi 5000 basis points all of 2025, and Annika opens row 2.4 of the whole flat's form 7H page
- **THEN** the annual repair entries are listed in full amounts with their total, no share is shown, and the total is row 2.4's amount

#### Scenario: A former owner's breakdown has no links
- **WHEN** Annika owned 5000 basis points of `Kuusikuja 3 B 12` until `2025-06-30`, no longer has access, and opens row 2.1 of its form 7H page for 2025
- **THEN** the rent payments of January to June are listed without links, and none paid after `2025-06-30` is listed

#### Scenario: A tenant after a former owner's sale is not named
- **WHEN** Jussi owned 5000 basis points of `Kuusikuja 3 B 12` until `2025-06-30`, Pekka Laine's tenancy starts on `2025-07-01`, and his rent for `2025-07` is paid on `2025-06-28`
- **THEN** row 2.1 of Jussi's form 7H page for 2025 lists that payment without Pekka Laine's name

#### Scenario: A one-off usage charge in the runs
- **WHEN** Annika owns 10000 basis points all of 2025, the parking usage charge is 1500 cents a month from `2024-01-01`, and June 2025 has the one-off amount 3000 cents with the note `Kaksi paikkaa`
- **THEN** row 2.5 is 19500 cents, and its parking part lists January to May 2025 at `15,00 €` a month, June 2025 at `30,00 €` with "Poikkeava kuukausi" and `Kaksi paikkaa`, and July to December 2025 at `15,00 €` a month

#### Scenario: A one-off month in the charges' runs
- **WHEN** Annika owns 10000 basis points all of 2025, the maintenance charge is 20000 cents a month from `2024-01-01`, and March 2025 has the one-off amount 0 cents with the note `Vastikevapaa kuukausi`
- **THEN** row 2.2 is 220000 cents, and its maintenance charge part lists January to February 2025 at `200,00 €` a month, `400,00 €` in all, March 2025 at `0,00 €` with "Poikkeava kuukausi" and `Vastikevapaa kuukausi`, and April to December 2025 at `200,00 €` a month, `1 800,00 €` in all

#### Scenario: The tenths of an improvement in row 2.5
- **WHEN** Annika owns 5000 basis points from `2020-01-01` on, an improvement of 1200000 cents with the ten-year deduction is dated `2024-09-15` with the note `Keittiöremontti`, and Annika opens row 2.5 for 2026
- **THEN** the improvements' tenths part lists `15.9.2024`, `Keittiöremontti`, `12 000,00 €` and `3/10`, linking to the entry's page, with the total `12 000,00 €`, a tenth `1 200,00 €`, the share `50 %` and `600,00 €`

