## Why

An improvement (_perusparannus_) of a let flat in a housing company is deducted in equal tenths over ten tax years from the year paid, at the owner's request, or added to the flat's acquisition cost (Tax Administration guidance _Vuokratulojen verotus_ 12.1.2026, §3.7.2; CONCEPT.md §4.5). Today the year summary leaves improvements out of every row and only lists them on the Not on form 7H card, so an owner who renovated a kitchen or a bathroom gets incomplete row 2.5 figures. The 2026 returns are filed in spring 2027, so this has to be ready and checked before then (#120).

## What Changes

- **A deduction choice on an improvement entry:** an expense in the category Improvement gets a choice, _tasapoisto 10 vuodessa_ (the ten-year deduction) or _hankintamenoon_ (added to the acquisition cost).
  - The form shows the choice only for an improvement. A new entry starts on the ten-year deduction (#120). The tax law's own default is the acquisition cost, and the deduction needs the owner's request, so the form says so.
  - The entry details show the choice: the ten tax years and row 2.5, or that it is added to the acquisition cost.
  - The choice can be changed by editing the entry, like any other field.
  - One choice per entry, for every owner of the flat.
- **The ten-year deduction in the year summary:** for each of the ten tax years from the year paid, row 2.5 gets a new part, _Perusparannusten tasapoistot_: a tenth of each improvement at the owner's share.
  - The share is the one on the payment date. It goes down with the owner's share at the end of each later year, and never up: a share bought later doesn't get a tenth of an improvement another owner paid.
  - When the owner's share falls, the sold part's remaining tenths are added to the acquisition cost in that year. When the share falls to 0, that year's tenth is not deducted either.
  - The rental income after costs and the tax estimate follow row 2.5, as they do now.
- **The Not on form 7H card:**
  - It shows the improvements paid in the year that are added to the acquisition cost.
  - It shows the remaining tenths added to the acquisition cost when the owner's share fell.
  - It notes that the remaining tenths also go to the acquisition cost when letting stops or the flat is taken into own use. The app can't see that.
- **The breakdown of row 2.5:** the new part lists each improvement being deducted with its payment date, note, full amount and which tenth the year is ("3/10").
- **A new check:** _Perusparannus ennen vuokrausta_ (improvement before letting) lists improvements dated before the flat's first tenancy. Those go to the acquisition cost and can't be deducted even in tenths (guidance §3.7.3, KHO 2003:21). Like every check, it changes no figure.
- **The year summary page:** the "Not included" note no longer says that improvements are not counted yet.
- **The PDF** shows the new part and the card's new lines, as it shows the rows and the card now.
- **The data export:** the entries spreadsheet gets a column for an improvement's deduction choice.
- **Existing improvement entries** get the ten-year deduction in the migration, so past years' row 2.5 may grow.
- **Not in this change:**
  - a choice per owner
  - when letting stops or the flat is in own use
  - a flat-wide total of acquisition cost additions on the flat details page (see design.md, Open questions)
  - improvements of a building (_rakennus_), which are depreciated differently; Kotivalo's flats are shares in a housing company

## Capabilities

### New Capabilities

None. The choice belongs to the entry and the deduction to the year summary, so the requirements go in the existing specs.

### Modified Capabilities

- `transactions`:
  - new: the deduction choice of an improvement
  - changed: the categories requirement describes the deduction; the entry details show the choice
- `year-summary`:
  - new: the ten-year deduction of an improvement
  - changed: row 2.5 includes the tenths; the Not on form 7H card; the checks (improvement before letting); the breakdown of row 2.5; the year summary page's "Not included" note
- `data-export`: changed: the entries spreadsheet holds an improvement's deduction choice

## Impact

- **Tables:** `transactions` gets a nullable column `improvement_deduction` (`ten_year` | `acquisition_cost`), set only for the category `improvement`. One migration adds it and sets `ten_year` on the existing improvement entries. No table is added.
- **Code:**
  - pure calculations: a new `features/year-summary/improvements.ts` (the tenths, the counted share, the remainder), `summary.ts` (row 2.5, the card, the check) and the breakdown
  - the transaction repository and the year summary's loader, which also reads the improvements of the nine earlier years, still with a fixed number of queries
  - `features/transactions/`: the schema, the form, the details and the hints
  - the PDF document and the data export's entries file
- **UI screens:**
  - the entry form (new entry and editing)
  - the entry details
  - the form 7H page (row 2.5, its breakdown, the Not on form 7H card, the checks)
  - the year summary page's note
  - The Design canvas has no screen for the choice. It uses the existing `ChoiceField` under the category, as the form's other choices do.
- **Term bank and messages:** a new term for the ten-year deduction (_tasapoisto_, `straight_line_depreciation`) in fi / sv / en, with the `translate` skill and a `term-critic` review. `basic_improvement` and `acquisition_cost` exist already.
- **Personal data:** none new. The choice is a code on an entry, so the privacy notice, `PRIVACY_DATE` and `TERMS_VERSION` stay.
- **User guide:** _Tulot ja menot_ (the choice) and _Lomake 7H_ (row 2.5, the card, the check), in all three languages, with screenshots.
