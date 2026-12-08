## ADDED Requirements

### Requirement: Ten-year deduction of an improvement
An improvement entry with the ten-year deduction ("Choosing how an improvement is deducted") SHALL be counted in row 2.5 of each of the ten tax years from the year of its date, the year paid, as a tenth of its amount at the holder's counted share. The counted share SHALL be the holder's share on the date paid, lowered to the holder's share at the end of each year from the year paid on, where it is lower, and never raised: the end of a year is 31 December, or today in the current year. A year's part SHALL be the sum of the year's tenths at their counted shares, rounded to the cent once, half up ("Shares on the cash basis"). In a year in which the counted share falls, the tenths of that share fall not yet deducted, that year's included, SHALL be added to the acquisition cost and shown on the Not on form 7H card, not in a row. When the holder's share on 1 January of the next year is lower than the counted share at the end of a year, and that day is not after today, the year's tenth SHALL still be deducted, the counted share SHALL be lowered to that share from the next year on, and the tenths of the fall after that year's SHALL be added to the acquisition cost and shown on that year's Not on form 7H card, not again in the next year. An improvement dated on a day the holder had no share SHALL NOT be counted for the holder. The whole flats count it at every owner's share summed. The tenths SHALL be computed, never stored, from the entries as they are now.

#### Scenario: The tenth in the year paid
- **WHEN** Annika owns 10000 basis points of `Kuusikuja 3 B 12`, logs an improvement of `12 000,00` today with the ten-year deduction, and opens the flat's form 7H page for this year
- **THEN** row 2.5 is `1 200,00 €`, with the part *Perusparannusten tasapoistot*

#### Scenario: Ten years and no more
- **WHEN** Annika owns 5000 basis points from `2020-01-01` on, and an improvement of 1200000 cents with the ten-year deduction is dated `2024-09-15`
- **THEN** the improvements' tenths part of row 2.5 is 60000 cents in each of 2024 to 2033, and 2034 has none

#### Scenario: The tenths of a year are rounded once
- **WHEN** Annika owns 3333 basis points all of 2025, and two improvements of 10000 cents each with the ten-year deduction are dated in 2025
- **THEN** the improvements' tenths part of 2025 is 667 cents (20000 × 3333 ÷ 10 ÷ 10000 = 666.6), not twice 333

#### Scenario: A share bought later does not add to the tenth
- **WHEN** Annika owns 5000 basis points until `2025-06-30` and 10000 from `2025-07-01`, and an improvement of 1200000 cents with the ten-year deduction is dated `2025-03-10`
- **THEN** the improvements' tenths part is 60000 cents in 2025 and in 2026

#### Scenario: Selling part of the share
- **WHEN** Annika owns 10000 basis points until `2026-06-30` and 5000 from `2026-07-01`, and an improvement of 1200000 cents with the ten-year deduction is dated `2024-03-10`
- **THEN** the improvements' tenths part is 120000 cents in 2025 and 60000 cents in 2026, and the 2026 Not on form 7H card adds 480000 cents to the acquisition cost: the eight tenths of 2026–2033 at 5000 basis points

#### Scenario: Selling the whole share
- **WHEN** Annika owns 10000 basis points until `2026-06-30` and none after, and an improvement of 1200000 cents with the ten-year deduction is dated `2024-03-10`
- **THEN** row 2.5 of 2026 has no tenths part, and the 2026 Not on form 7H card adds 960000 cents to the acquisition cost

#### Scenario: Selling the whole share on 31 December
- **WHEN** Annika owns 10000 basis points until `2026-12-31` and another owner owns the flat from `2027-01-01`, and an improvement of 1200000 cents with the ten-year deduction is dated `2024-03-10`
- **THEN** the improvements' tenths part of 2026 is 120000 cents, the 2026 Not on form 7H card adds 840000 cents to the acquisition cost: the seven tenths of 2027–2033, and the flat is not in Annika's 2027 summary

#### Scenario: An improvement before the share is not counted
- **WHEN** Annika's share of `Rantatie 15 C 21` starts on `2025-07-01`, and an improvement with the ten-year deduction is dated `2025-03-10`
- **THEN** none of its tenths is counted for Annika in any year

#### Scenario: The whole flat's tenth
- **WHEN** Annika and Jussi own 5000 basis points each all of 2025, and an improvement of 1200000 cents with the ten-year deduction is dated in 2025
- **THEN** the whole flat's improvements' tenths part of 2025 is 120000 cents

## MODIFIED Requirements

### Requirement: The year summary page
A signed-in user SHALL be able to open the year summary page `/year-summary` from Taxes in the bottom bar. It SHALL show one year at a time, chosen with previous and next year buttons ("The year the summary opens on"), with the year in the URL (`?year=2025`). It SHALL show the user's own share unless another person or the whole flats are chosen ("Choosing whose figures"). For the own share, the page SHALL show a card for each flat in the summary ("Flats in the year summary"), in address order. Each card SHALL show the address, the housing company's name and Business ID or that they are missing, the user's share, row 2.1 and the sum of rows 2.2–2.5 ("Form 7H rows of the own share"), and a chip for each check ("Checks in the year summary"). Selecting a card SHALL open the flat's form 7H page for the same year. Flats the user can see but which are not in the summary SHALL be named in a "Not included" note, with the reason that the user had no share in them that year. The note SHALL also say that loan interest is not on form 7H. For the current year the heading SHALL name the months counted so far, e.g. "tammi–marras". When no flat is in the summary, the page SHALL say that the user had no ownership share in any flat that year, and still offer the selector when the year has owners to choose.

#### Scenario: The cards of the flats owned in the year
- **WHEN** Annika owns 5000 basis points of `Kuusikuja 3 B 12` and `Rantatie 15 C 21`, and opens Taxes and the year 2025
- **THEN** the page shows a card for each flat with its row 2.1 and the sum of rows 2.2–2.5 of her share, and selecting `Kuusikuja 3 B 12` opens `/year-summary/<its id>?year=2025`

#### Scenario: A flat without a share is named, not summarised
- **WHEN** Annika also sees `Hallilantie 12 B 8` with a share of 0 basis points all of 2025
- **THEN** the page has no card for `Hallilantie 12 B 8`, and the "Not included" note names it

#### Scenario: No share in any flat
- **WHEN** Jussi, a member of `Kuusikuja 3 B 12` without a share, opens Taxes for 2025, and Annika owned all of it that year
- **THEN** the page says he had no ownership share in any flat that year, shows no cards, and offers the selector with Annika and the whole flats

#### Scenario: Moving to the previous year
- **WHEN** Annika has owned `Kuusikuja 3 B 12` since `2024-05-01`, and selects the previous year on 2025
- **THEN** the page shows 2024 with the card of `Kuusikuja 3 B 12`, and the URL has `?year=2024`

### Requirement: Form 7H rows of the own share
For each flat in the summary and each year, the year summary SHALL compute the rows of form 7H for the user's share, each from its parts. All of them are computed from the stored payments, entries, periods and deposit returns, never stored:
- **2.1** (*Bruttovuokratulot*): rent payments by payment date in the year, the tenant fees and the rent kept from a deposit ("Rent kept from the deposit") included, whatever month they are for; and income entries (tenant's water charge, other income) dated in the year
- **2.2** (*Hoitovastikkeet ja vesimaksut*): the maintenance charges of the year's months, the water usage charges, and water charge entries
- **2.3** (*Tuloutetut pääomavastikkeet*): the financing charges of the months whose treatment on the month's first day is income-recognised
- **2.4** (*Vuosikorjaukset*): annual repair entries, less the damage compensation kept from deposits returned in the year (*Vakuudesta korvatut vahingot*), a negative part of at most the annual repairs part, so the row is never below 0
- **2.5** (*Muut kulut*): insurance and other expense entries, the parking, sauna and other usage charges, and the tenths of the improvements deducted in tenths (*Perusparannusten tasapoistot*, "Ten-year deduction of an improvement")

A charge or usage charge month SHALL be counted in the year of the month, for the months up to the current one. Each part SHALL be the sum of its amounts at the user's share, rounded to the cent once, half up ("Shares on the cash basis"); the damage compensation part SHALL be capped after rounding. A row is the sum of its parts. Rent computed from the rent periods SHALL NOT be used. An improvement entry SHALL NOT be in any row in full, and improvements added to the acquisition cost and capitalised financing charges SHALL NOT be in any row ("The Not on form 7H card").

**No Playwright test:** a pure calculation over many periods and dates; the form 7H page's Playwright test shows rows computed by it.

#### Scenario: Rent counts in the year it was paid
- **WHEN** Annika owns 10000 basis points, the rent is 89000 cents, and the payments for January to November 2025 are made in their own months, and December 2025's on `2026-01-02`
- **THEN** row 2.1 of 2025 is 979000 cents, and December's payment is in row 2.1 of 2026

#### Scenario: Income entries add to the rent
- **WHEN** Annika owns 10000 basis points, the year's rent payments are 979000 cents, and an other income entry of 12000 cents is dated `2025-05-10`
- **THEN** row 2.1 is 991000 cents, with the parts rent payments 979000 and other income 12000

#### Scenario: Maintenance charges and water in row 2.2
- **WHEN** Annika owns 5000 basis points all of 2025, the maintenance charge is 19617 cents a month from `2024-01-01`, a water usage charge per occupant 2017 cents with one occupant, and a water charge entry of 3600 cents dated `2025-06-15`
- **THEN** row 2.2 of 2025 is 131604 cents: maintenance charges 117702, water usage charges 12102 and water charge entries 1800

#### Scenario: An income-recognised financing charge in row 2.3
- **WHEN** Annika owns 5000 basis points, the financing charge `Putkiremontti` is 6050 cents a month all of 2025, and the treatment is income-recognised from `2025-01-01`
- **THEN** row 2.3 of 2025 is 36300 cents

#### Scenario: A treatment change during the year
- **WHEN** the same financing charge's treatment is capitalised until `2025-06-30` and income-recognised from `2025-07-01`
- **THEN** row 2.3 of 2025 is 18150 cents, and the capitalised financing charges are 18150 cents

#### Scenario: Entries in rows 2.4 and 2.5
- **WHEN** Annika owns 5000 basis points, and the year has an annual repair of 134200 cents, an insurance of 18600 cents and a parking usage charge of 1200 cents a month all year
- **THEN** row 2.4 is 67100 cents and row 2.5 is 16500 cents: insurance 9300 and parking 7200

#### Scenario: Damage kept from a deposit lowers row 2.4
- **WHEN** Annika owns 5000 basis points, an annual repair of 60000 cents is dated `2027-01-20`, and a deposit return on `2027-01-15` keeps 20000 cents for damage
- **THEN** row 2.4 of 2027 is 20000 cents: annual repairs 30000 and damage compensation −10000

#### Scenario: Damage compensation over the repairs leaves row 2.4 at 0
- **WHEN** Annika owns 10000 basis points, an annual repair of 15000 cents is dated in 2027, and a return in 2027 keeps 20000 cents for damage
- **THEN** row 2.4 of 2027 is 0: annual repairs 15000 and damage compensation −15000

#### Scenario: The current year counts the months so far
- **WHEN** today is `2026-11-25`, and the maintenance charge is 20000 cents a month all of 2026 with Annika's share 10000 basis points
- **THEN** row 2.2 of 2026 is 220000 cents, for January to November

#### Scenario: A tenth of an improvement in row 2.5
- **WHEN** Annika owns 5000 basis points all of 2025, an insurance of 18600 cents is dated in 2025, and an improvement of 1200000 cents with the ten-year deduction is dated `2024-09-15`
- **THEN** row 2.5 of 2025 is 69300 cents: insurance 9300 and the improvements' tenths 60000

### Requirement: The Not on form 7H card
The form 7H page SHALL show, apart from the rows, a card of amounts not reported on form 7H, each at the user's share for the year:
- the capitalised financing charges: the financing charges of the months whose treatment is capitalised, added to the acquisition cost
- the improvement entries dated in the year with the acquisition cost choice ("Choosing how an improvement is deducted"), added to the acquisition cost
- the tenths of improvements with the ten-year deduction added to the acquisition cost because the counted share fell in the year ("Ten-year deduction of an improvement"), with a note that the tenths not yet deducted also go to the acquisition cost when the flat is no longer let or is taken into own use
- the damage compensation kept from deposits returned in the year that is more than the year's annual repairs ("Form 7H rows of the own share"), with a note that it is tax-free compensation and that repair costs are deductible only where they exceed it

An amount of 0 SHALL be left out, and the card SHALL be left out when all are 0.

**No Playwright test:** a capitalised treatment, improvements and returned deposits in the past need data a browser test would set up through many forms; the amounts are covered by Vitest, and the form 7H page's Playwright test checks that the card is left out without them.

#### Scenario: Capitalised financing charges
- **WHEN** Annika owns 5000 basis points, and the financing charge of 7883 cents a month is capitalised all of 2025
- **THEN** the card shows the capitalised financing charges 47298 cents, and row 2.3 is 0

#### Scenario: An improvement added to the acquisition cost
- **WHEN** an improvement entry of 120000 cents with the acquisition cost choice is dated `2025-04-02`, and Annika owns 5000 basis points
- **THEN** the card shows improvements added to the acquisition cost 60000 cents, and no row includes it

#### Scenario: An improvement deducted in tenths is not on the card
- **WHEN** an improvement entry of 120000 cents with the ten-year deduction is dated `2025-04-02`, and Annika owns 5000 basis points all year
- **THEN** the card shows no improvements, and row 2.5 includes its tenth 6000 cents

#### Scenario: Damage compensation over the repairs is shown
- **WHEN** Annika owns 10000 basis points, the year's annual repairs are 15000 cents, and a return in the year keeps 20000 cents for damage
- **THEN** the card shows the damage compensation not deducted, 5000 cents, with the note that it is tax-free

### Requirement: Checks in the year summary
The year summary SHALL show what needs checking, without changing any figure:
- **Months not fully paid:** months of the year up to the current one, in the user's ownership, whose rent status is late or partly paid (rent-payments, "The rent status of a month"), named with the month, and partly paid with the amount missing. It opens the rent payments page of the year.
- **Vacant months:** whole calendar months of the year up to the current one in which no tenancy ran on any day, while the user had a share and the month had charges or usage charges. It says that their charges are deducted, but only if the flat was offered for rent.
- **Missing housing company details:** any of the housing company's name, Business ID or apartment number missing.
- **Treatment not set:** months with a financing charge above 0 but no treatment. Their financing charges are left out of row 2.3 and of the capitalised sum, and the check opens the charge amounts page.
- **Improvement before letting:** improvement entries with the ten-year deduction dated in the year, on a day with the user's share, before the start of the flat's first tenancy, or in a flat with no tenancy. It says that an improvement made before the flat is let goes to the acquisition cost and is not deducted even in tenths, and names each entry, opening it.
- **Share changed:** the user's share changed during the year, with the date and the shares before and after. A share that starts during the year changes from 0 %, and one that ends changes to 0 %.

On the year summary page each check SHALL be a chip on the flat's card; on the form 7H page each SHALL be listed with its explanation.

#### Scenario: A month not paid
- **WHEN** Annika's tenant's rent is 89000 cents due on the 5th, and December 2025 has no payment
- **THEN** the 2025 summary card shows a chip for one month not paid, and the form 7H page names December 2025 and opens the rent payments page

#### Scenario: A partly paid month
- **WHEN** November 2025 has a payment of 50000 cents of 89000
- **THEN** the form 7H page names November 2025 as partly paid with `390,00 €` missing

#### Scenario: Vacant months with charges
- **WHEN** the only tenancy of `Rantatie 15 C 21` ended on `2025-09-30`, and the maintenance charge is 24458 cents a month all year
- **THEN** the check names October to December 2025 as vacant, and their maintenance charges are in row 2.2

#### Scenario: A financing charge without a treatment
- **WHEN** the financing charge is 6050 cents a month all of 2025, and no treatment is set
- **THEN** the check says the treatment is not set for 12 months, row 2.3 is 0, and the card of capitalised financing charges is not shown

#### Scenario: A share change
- **WHEN** Annika's share changes from 5000 to 10000 basis points on `2025-07-01`
- **THEN** the check says her share changed on `1.7.2025` from `50 %` to `100 %`

#### Scenario: A share bought during the year
- **WHEN** Annika's first share of `Rantatie 15 C 21`, 5000 basis points, starts on `2025-10-01`
- **THEN** the check says her share changed on `1.10.2025` from `0 %` to `50 %`

#### Scenario: An improvement before the first tenancy
- **WHEN** Annika's first tenancy of `Rantatie 15 C 21` starts on `2025-06-01`, and an improvement with the ten-year deduction is dated `2025-04-20`
- **THEN** the check names the improvement of `20.4.2025` as made before letting, and row 2.5 still includes its tenth

#### Scenario: An improvement during a tenancy is not checked
- **WHEN** the first tenancy starts on `2025-06-01`, and an improvement with the ten-year deduction is dated `2025-08-05`
- **THEN** there is no check for improvements before letting

### Requirement: The breakdown of a form 7H row
Each row 2.1–2.5 on the form 7H page SHALL open and close its breakdown. The rows SHALL start closed. Opening a row SHALL NOT change any figure, and the row's copy button SHALL NOT open or close it.

**Parts and their items:** an open row SHALL list each of its parts ("Form 7H rows of the own share") under the part's name, with the items the part is counted from:
- **rent payments:** each payment paid in the year, with its payment date, the month it is for, the tenant and its amount. A payment of rent kept from a deposit is labelled _Vakuudesta_.
- **entries:** each entry dated in the year, with its date, its note (or its category without a note) and its amount.
- **charges and usage charges of the months** (maintenance charge, each financing charge, each usage charge): runs of consecutive months with the same monthly amount, each with its months, the monthly amount and the run's total. A month with a one-off charge ("A one-off charge for a month") SHALL be a run of its own, marked *Poikkeava kuukausi* with its note, also when its amount equals a month next to it. A named financing charge or a usage charge with a description shows that name.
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

#### Scenario: A one-off month in the charges' runs
- **WHEN** Annika owns 10000 basis points all of 2025, the maintenance charge is 20000 cents a month from `2024-01-01`, and March 2025 has the one-off amount 0 cents with the note `Vastikevapaa kuukausi`
- **THEN** row 2.2 is 220000 cents, and its maintenance charge part lists January to February 2025 at `200,00 €` a month, `400,00 €` in all, March 2025 at `0,00 €` with "Poikkeava kuukausi" and `Vastikevapaa kuukausi`, and April to December 2025 at `200,00 €` a month, `1 800,00 €` in all

#### Scenario: The tenths of an improvement in row 2.5
- **WHEN** Annika owns 5000 basis points from `2020-01-01` on, an improvement of 1200000 cents with the ten-year deduction is dated `2024-09-15` with the note `Keittiöremontti`, and Annika opens row 2.5 for 2026
- **THEN** the improvements' tenths part lists `15.9.2024`, `Keittiöremontti`, `12 000,00 €` and `3/10`, linking to the entry's page, with the total `12 000,00 €`, a tenth `1 200,00 €`, the share `50 %` and `600,00 €`
