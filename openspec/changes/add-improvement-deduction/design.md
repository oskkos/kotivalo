## Context

The tax rules come from the Tax Administration's guidance _Vuokratulojen verotus_ (12.1.2026), read for this change:

- **§3.7.2:**
  - An improvement of a let flat in a housing company goes to the flat's acquisition cost by default.
  - At the owner's request it is deducted instead in equal annual amounts over ten tax years, starting from the year it is paid.
  - A year's tenth that isn't claimed is added to the acquisition cost and can't be caught up.
  - When letting ends before the ten years are over, because of a sale or own use, the tenths not yet deducted are added to the acquisition cost.
- **§3.7.3:** an improvement made right after buying the flat, before it is let, goes to the acquisition cost and can't be deducted even in tenths (KHO 2003:21). A lease signed before the renovation isn't enough: the tenant has to live there.
- **§3.1:** co-owners deduct by their ownership share, whoever paid.
- **The 7H instructions** (4.2.2026) mention the ten-year deduction after row 2.5, _Muut kulut_, and name no other field for it. CONCEPT.md §4.5 already places it in row 2.5.

What the guidance does not settle for a flat:
- whether the tenth of the year of a sale is still deducted (for a building it isn't, §3.9.5);
- whether co-owners may choose differently.

The code today:
- `CATEGORIES.improvement.row` is `null`.
- `collect()` in `summary.ts` puts the year's improvement entries on the outside list, and `FlatYear.outside.improvements` shows them on the Not on form 7H card.
- The year summary reads only the year's entries (`transactionRepository.forPropertiesYear`).
- The summary is pure: items with a share on a date, summed by part, and each part rounded once (`Weighted`, `toCents`).
- The breakdown (`breakdown.ts`) groups a part's items by share.

## Goals / Non-Goals

**Goals:**
- The owner chooses per improvement entry between the ten-year deduction and the acquisition cost, with the ten-year deduction as the form's starting value (#120).
- Row 2.5 of each of the ten tax years holds a tenth of each improvement at the owner's counted share, with the same rounding and breakdown rules as every other part.
- A sold share's remaining tenths are shown as added to the acquisition cost in the year the share fell.
- The year summary still reads a fixed number of queries whatever the number of flats.

**Non-Goals:**
- A choice per owner. One choice per entry applies to every owner.
- Knowing when letting stops or the flat is in own use. The card notes it instead.
- A building's depreciation (§3.9).
- A flat-wide total of acquisition cost additions on the flat details page (Open questions).
- Changing an improvement already deducted in a filed year. The app can't know what was filed.

## Decisions

### The choice is a nullable column on the entry

`transactions.improvement_deduction`, `text` with the enum `IMPROVEMENT_DEDUCTIONS = ['ten_year', 'acquisition_cost']`, nullable.
- It is set when the category is `improvement`, and null otherwise.
- The Zod schema requires it for an improvement (`transaction_improvement_deduction_invalid`) and drops it for the other categories, so a form that switches category away from Improvement saves null.

*Alternatives:*
- **Two categories, "improvement, ten years" and "improvement, acquisition cost":** this would reuse the category's row mapping, but would multiply the category list and the hints. The choice also isn't a different kind of cost.
- **A table of choices per owner:** this is the per-owner choice, out of scope.

### The migration sets the ten-year deduction on existing improvements

`pnpm db:generate` gives the `ALTER TABLE … ADD COLUMN`. The same migration file gets `UPDATE transactions SET improvement_deduction = 'ten_year' WHERE category = 'improvement'`. That is plain SQL, and the file is edited before it is committed or applied.

Migrations run before the new code is live, so for a moment the old code can still save an improvement with null. The reads therefore treat a null on an improvement as `ten_year`, in one helper, `deductionOf(entry)`.

### One query reads the year's entries and the earlier years' improvements

`forPropertiesYear(ids, year)` becomes `forYearSummary(ids, year)`. It returns:
- the year's entries;
- the ten-year improvements dated in the nine years before.

Both come from one `WHERE` with an `OR`. The query count stays the same, and `property-data.server.test.ts` and `list-reads.server.test.ts` keep their bounds. The index `transactions_property_date_idx` covers the date range.

### The tenths are a pure module, `features/year-summary/improvements.ts`

`improvementYear(entries, ownership, holder, year, today)` returns three lists of `Item`s for `collect()` to add:
- `tenths`: row `2.5`, part `improvement_tenths`;
- `toAcquisitionCost`: the improvements paid in the year with the acquisition cost choice, outside any row, part `improvement`;
- `remainder`: the tenths moved to the acquisition cost because the share fell, outside any row, part `improvement_remainder`.

**The counted share** of an improvement for the holder, year by year:
- `s(paid year) = share on the payment date`; `s(y) = n(y − 1)`, the counted share after the turn of the previous year
- `c(y) = min(s(y), share at the end of y)`, the counted share of year `y`'s tenth
- `n(y) = min(c(y), share on 1 January of y + 1)` once that day is not after today, otherwise `c(y)`

"The end of a year" is 31 December, or today in the current year. A fall from 31 December to 1 January, a sale whose last day is 31 December, belongs to the year that ends: that year's tenth is deducted at `c(y)` and the fall `c(y) − n(y)` takes the tenths after it, so the next year starts from the lowered share and doesn't count the fall again. Without it a seller of the whole share on 31 December would see the remainder only in the next year, in which they have no share and so no card.

The share never goes up after payment. A share bought later doesn't get a tenth of an improvement another owner paid, and a sold share takes its remaining tenths with it (§3.7.2, §3.1).

*Alternative:* the share on each year's first day or on the payment date only. That gives a seller tenths after the sale, and a buyer tenths of a cost they never paid.

**A year's tenth** is an `Item` of the whole flat's amount at `c(y)`, with a `divisor` of 10. It is listed while `y` is within the ten years and `c(y) > 0`.

`Weighted` sums `cents × basisPoints` per part as now, and rounds with the divisor: `floor((2 × sum + divisor × 10000) / (2 × divisor × 10000))`. The arithmetic stays integer, and each year's part is rounded once, half up, as "Shares on the cash basis" requires. Over ten years the tenths may differ from the share of the whole amount by a few cents. The guidance asks for equal annual amounts, so each year rounds its own.

*Alternative:* split the share's cents exactly, with the last year taking the remainder. Rejected, because every other part is rounded once from its exact sum.

**The remainder:** in a year where `c(y) < s(y)`, the item is:
- the whole flat's amount
- at `s(y) − c(y)` basis points
- with a multiplier of `(10 − k) / 10`, where `k` is the number of tenths before `y`

So when the share falls to 0 in a year, that year's tenth and the later ones go to the acquisition cost. Where `n(y) < c(y)`, the year also has an item at `c(y) − n(y)` basis points with a multiplier of `(10 − k − 1) / 10`, the tenths after the year's own; none in the tenth year.

*Alternative:* still deduct the tenth of the year of sale. Rejected because the guidance is silent for a flat, the rule for a building says no, and deducting less is the safer side for the owner. This is in Open questions.

**Items left out:** as today, nothing is listed when the share on the payment date is 0.

### Row 2.5, the card and the check in `summary.ts`

- `CATEGORIES.improvement.row` stays `null`. The category's own row is "none in the year paid", and the tenths come from `improvements.ts`.
- `PART_ORDER` gets `improvement_tenths` after `other_expense`.
- `FlatYear.outside`:
  - `improvements` now means the improvements paid in the year with the acquisition cost choice;
  - new: `improvementRemainder`.
- New check kind `improvement_before_letting` with the entries:
  - ten-year improvements dated in the year, on a day with the holder's share above 0;
  - dated before the start of the flat's first tenancy, or the flat has none.

  It names each entry and opens it, so the owner can change it to the acquisition cost. It changes no figure, like every check.

### The breakdown of row 2.5

`breakdown.ts` lists the `improvement_tenths` items with:
- the payment date;
- the note, or the category;
- the full amount;
- the tenth: `n/10`, n = year − paid year + 1.

Groups by share work as now. A group's total is the full amounts, then a line _Kymmenesosa_ (a tenth) with the total ÷ 10, then the share. The part's amount is the row's, so the breakdown never disagrees with the row.

### The form, the details, the PDF and the export

- **`TransactionForm.tsx`:** a `ChoiceField` _Vähennystapa_ under the category, shown only for Improvement:
  - _Tasapoisto 10 vuodessa_, the starting value for a new entry;
  - _Hankintamenoon_.

  The hint under it says:
  - that the ten-year deduction is made only on the owner's request, starting from the year paid;
  - that what is left goes to the acquisition cost on a sale or when letting stops.
- **The details:** show the choice, and for the ten-year deduction the years (`2026–2035`) and row 2.5.
- **`pdf-document.ts`:** shows the new part and the card's new line from the `FlatYear` it already gets.
- **`export-files.ts`:** gets a column in the entries file with the choice's text. It is empty for the other categories.

## Risks / Trade-offs

- **Past years change:** the migration's `ten_year` moves existing improvements into row 2.5 of their year and the next nine, so a year already filed can now show a higher row 2.5. → The guide says that the figures follow the entries as they are now, and an owner who chose the acquisition cost changes the entry.
- **The first tenancy is a proxy for "the tenant lives there":** the check is only a check. → It changes no figure and says why.
- **The ten-year deduction as the starting value** differs from the law's default. → The hint says the deduction is made at the owner's request, and the choice is visible on the form, the details and the export (#120 asked for this default).
- **One choice for all co-owners** may not match what each one claims. → It is listed in Open questions, and the choice is easy to see and change.
- **Reading nine earlier years of entries** adds rows to one query, not queries. The improvements are few.

## Migration Plan

1. The migration adds the column and sets `ten_year` on existing improvements. It keeps the running version working: the old code doesn't read the column.
2. The deploy brings the new reads, with `deductionOf()` covering improvements saved between the migration and the deploy.
3. Rollback: the old code ignores the column. Dropping it would need a later migration and isn't planned.

## Open Questions

- **The tenth of the year of a sale:** deducted or not? Decided "not" above. The guidance is silent for a flat, and the building rule says no.
- **A choice per owner:** may co-owners choose differently? The guidance doesn't say. Left out until someone needs it.
- **A flat-wide acquisition cost total on the flat details page (#120):**
  - The details page shows the whole flat's capitalised financing charges.
  - Adding acquisition-cost improvements there would be a flat-wide figure.
  - The remainders of the ten-year deduction depend on each owner's share history, and the acquisition cost that matters is each owner's on a sale.
  - Proposed to leave it out of this change and add it with an owner's acquisition cost view later. **Confirm or reject.**
