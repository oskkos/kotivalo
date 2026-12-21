## Why

The year summary names a flat's vacant months (*Tyhjillään: loka–joulukuu 2025*) and says their charges and usage charges are deductible only if the flat was offered for rent, but it doesn't say how much they are. When the flat was not offered for rent, the owner has to take those costs off form 7H. Today they work the amount out by hand from the charges page and the usage charges by month page, and neither page marks which months were vacant (#291).

## What Changes

- The vacant months check in the year summary names, besides the months, what their costs are on each form 7H row they are in (2.2, 2.3, 2.5), at the share the summary is for, and their total. The form 7H page and the PDF show it in the check's explanation. The chip on the year summary card stays as it is (*3 kk tyhjillään*).
- The amounts count only what is in the rows: the maintenance charge, an income-recognised financing charge and the usage charges. A capitalised financing charge and one without a treatment are in no row, so they are not in the amount.
- Which month is vacant stays as it is: a whole calendar month in which no tenancy ran on any day.
- The charges page (*Vastikkeet kuukausittain*) and the usage charges by month page (*Käyttömaksut kuukausittain*) mark each vacant month with *Tyhjillään* by the same rule, and say what the mark means. They are the whole flat's amounts, so the mark doesn't depend on anyone's share.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `year-summary`: "Checks in the year summary" (the vacant months' costs by row and in total).
- `recurring-amounts`: "The charges page" (vacant months marked).
- `usage-charges`: "The usage charges by month page" (vacant months marked).

## Impact

- `src/features/year-summary/summary.ts` (`collect()` and the `vacant` check carry the costs by row), `check-text.ts` (the explanation with the amounts), their tests; the form 7H page and the PDF use `checkText()` as they do now.
- One rule for a vacant month, shared by the year summary and both pages, in `src/features/tenancies/` next to the tenancy status.
- `getRecurringAmounts` gets the flat's tenancy dates (start and end only) for the charges page; the usage charges page already reads the tenancies with their occupants.
- `ChargesPage.tsx`, `UsageChargesByMonthPage.tsx`, their component tests, and the Playwright specs of the two pages and the form 7H page.
- Messages in Finnish, Swedish and English: the check's explanation with the amounts, the *Tyhjillään* mark and its explanation.
- User guide pages `vuosiyhteenveto.mdx`, `vastikkeet.mdx` and `kayttomaksut.mdx`, in `sv/` and `en/` too.
- No tables, migrations or new dependencies.
- UI: the form 7H page of a flat, the year summary PDF, the charges page and the usage charges by month page. I haven't checked the Design canvas for this change; the mark and the amounts are not drawn there.
