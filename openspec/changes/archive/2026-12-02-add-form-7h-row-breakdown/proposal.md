## Why

The form 7H page shows each row's amount and its parts on one line ("Hoitovastike 1 440,00 € · Vesi 240,00 €"), but not the payments, entries and charges a part is made of. When filling in the tax return, the user can't see from the page whether an entry is missing, in the wrong row or counted twice. They have to go through the Entries, rent payments and charges pages one by one and do the share arithmetic themselves.

## What Changes

- Each row 2.1–2.5 on the form 7H page opens and closes. An open row lists, under each part, the items the part is made of:
  - rent payments with the payment date, the month they are for and the tenant, linking to the month's payments page; rent kept from a deposit is labelled as such
  - income and expense entries with the date and the note (or the category), linking to the entry's page
  - maintenance, financing and usage charges as runs of months with the same monthly amount ("Tammi–kesäkuu 2025 · 196,17 €/kk")
  - damage kept from a deposit with the return date and the tenant, and how much of it the annual repairs allow
- The items are in full amounts, for the whole flat. Under them, the part's total, the share and the part's amount ("Yhteensä 1 342,00 € · osuus 50 % = 671,00 €"). When the share changed during the year, each share has its own subtotal. The result is always the part's amount on the page.
- Items dated on a day when the person's share was 0 are not listed, because they count nothing.
- The breakdown is shown for the own share, another owner's figures and the whole flat (no share line at 100 %). A former owner sees it without links, because they no longer have access to the flat's pages.
- The rows start closed. The copy button stays a separate touch target and doesn't open the row.
- Not changed:
  - the figures themselves, and how they are rounded
  - the year summary page's cards
  - the PDF
  - the Not on form 7H card (improvements and capitalised financing charges get no breakdown in this change)

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `year-summary`:
  - adds the requirement "The breakdown of a form 7H row"
  - "The form 7H page of a flat" says that each row opens its breakdown

## Impact

- **Tables:** none added or altered.
- **Calculation:** `src/features/year-summary/summary.ts`:
  - The form 7H rows are computed from a list of items, each with its row, part, full amount, date and share.
  - A new pure function groups the same items into each row's breakdown. The rows and their rounding stay as they are.
- **Server:**
  - The form 7H page's server function `getFlatYear` returns the breakdown in `FlatYearView` (`view.ts`). The year summary's cards and the PDF don't get it.
  - The rent payments read for the summary (`rent-payment.repository.server.ts`, `forProperties`) also selects whether a payment is rent kept from a deposit.
  - No new queries.
- **UI:**
  - `FlatTaxPage.tsx`: the rows become disclosures.
  - New messages in `messages/{fi,sv,en}.json`.
- **Design canvas:** the screen is `Verot7H` (with `Verot7HHenkilo`, `Verot7HKoko` and `Verot7HMuutos`). A new artboard `Verot7HErittely` shows an open row, and one with a share change.
- **User guide:** `docs/guide/src/content/docs/lomake-7h.mdx` and its capture script.
