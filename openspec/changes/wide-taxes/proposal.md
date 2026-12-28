## Why

On a computer the year summary is a 1040 px column of cards that show only the sum of the costs, so comparing form 7H's rows between flats means opening each flat. A flat's form 7H page has no way to the next flat but through the summary (issue #323, its last step). The boards were agreed on 2026-12-26.

## What Changes

- From 1200 px, the year summary's flats are a table with form 7H's rows 2.1–2.5, the result and the totals. *Lataa PDF*, the result with its tax estimate, and the reminders are in a column on the right.
- From 1200 px, a flat's form 7H page has the summary's flats on the left, the rows in the middle, and the checks with the flat's details on the right.
- A small fix for every width: a row's name that wraps no longer splits into two columns on the form 7H page.
- Different from the boards: the year is changed with the arrows, as in a narrower window, not chosen from buttons; the link to *Kysy verotuksesta* and the intro stay above the table.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `year-summary`: a new requirement for the table; the page, the rental income after costs card and the PDF button refer to it.
- `tax-help`: the card is beside the choice of whose figures from 1200 px.
- `layout`: both pages use the 1600 px column; the summary's grid of cards ends at 1200 px; the form 7H page's three columns.

## Impact

- **Tables:** none. No schema change or migration.
- **Server:** the year summary's cards carry the five rows' amounts, and the form 7H page the summary's flats with the person's share, from the same calculation. No figure changes.
- **Features:** `year-summary/` (`YearSummaryPage`, new `FlatsTable`, `FlatTaxPage`, `view.ts`, `year-summary.server.ts`).
- **Messages:** `flat_tax_back_year` and `year_summary_table_title` in three languages.
- **Personal data:** none new.
- **UI screens and the Design canvas:** *1920 · Verot* and *1920 · Lomake 7H*.
- **User guide:** `vuosiyhteenveto.mdx`, `lomake-7h.mdx` and `index.mdx` in three languages.
