## Context

The list of what needs attention (`src/features/attention/`, openspec: attention) shows a flat's treatment item while any month since last January has a financing charge above 0 and no treatment.

The financing charge treatment is a period sequence like the amounts. It goes through `src/server/db/periods.ts`, which has two changes: `periodWrite` adds a period after the latest or corrects the latest, and `periodUndo` deletes the latest. `setFinancingTreatment` (`recurring-amounts.server.ts`) refuses a date before the latest start with `amount_date_too_early`.

So when the treatment was set to start later than the financing charge, the earlier months can't be filled. The item stays on the list, and its text doesn't name the months.

## Goals / Non-Goals

**Goals:**
- The treatment item names its months and opens the form ready to fill the first of them.
- The form fills the months before the first treatment period without touching any later period.
- The titles of the rent and charges items say what is meant.

**Non-Goals:**
- **A gap between two periods:** none can exist, since the periods of a sequence are contiguous.
- **Any other sequence:** the rent, the charges and the fees still refuse a date before their latest period.
- **The document card's suggestion** (`charge-invoice-reading/treatment.ts`) compares with the latest period only, as now.
- **Correcting or undoing a period other than the latest:** see Risks.

## Decisions

### 1. The same treatment extends the first period; the other one is a period of its own

Setting the first period's treatment from an earlier date moves that period's start back. Setting the other treatment adds a period that ends the day before the first period's start. Either way, a month that had a treatment keeps it.

**Rejected alternative:** always adding a period of its own. The history would then show two periods in a row with the same treatment ("1.7.2026 alkaen Rahastoitu" above "1.1.2026 alkaen Rahastoitu"). That would read as a change that never happened.

### 2. One change in `periods.ts`, `periodStartEarlier`

`periods.ts` is the one place where single-value sequences change, so the new change goes there and not into the treatment repository. It is a single statement, so it runs with `applyPeriodChange` and needs no batch.

- **Arguments:** the sequence, the value, `from` and the first period's start as read (`firstStart`).
- **Same value:** it updates the row starting at `firstStart` with that value, so that it starts at `from`.
- **Other value:** it inserts a row from `from` to `dayBefore(firstStart)`, from the parent like `periodWrite`'s insert.
- **Guards:** each statement carries the sequence's recording check (`owned`) and checks two things:
  - the first row still starts at `firstStart`;
  - no row of the sequence starts before it.

  So a concurrent change applies nothing, and the server answers `changedMeanwhile` as for the other writes.
- Only the treatment's sequence uses it.

### 3. The server picks the change by the date

`setFinancingTreatment` reads the periods and branches on `from`:

| `from` | Date checks | Change |
|---|---|---|
| Before the first period's start | Month start and ownership only (`validateAmountDate` with no `latestStart`) | `periodStartEarlier` |
| Before the latest period's start | — | Refused with `treatment_date_between_changes` |
| Otherwise | As now | `periodWrite`, as now |

It is recorded as `financing_treatment.set` with `from` and `corrected: false`, so the change history and the notifications to co-owners need no new kind.

### 4. The item carries its months, the text is formatted where it is shown

- **The item:** the `treatment_not_set` item gets `months: Month[]`, oldest first, collected by the same loop that decides whether there is an item.
- **Its line:** `attentionText()` writes each run of consecutive months with `formatMonthRange()`, joined by `formatList()`, with no message of its own. `formatMonthRuns()`, which the year summary's unpaid check uses, writes a range only from three months up. The line about form 7H stays for the charges item.
- **Its link:** `attentionPath()` adds `?from=<first month>-01`. The treatment route already reads `from` into the form (`treatmentSearch`), as the document card does.
- **Ownership:** months before the first ownership month are left out, since the form refuses them. `getAttention` reads the periods with `rowsFor()`, one more query for all the flats.
- **Rejected alternative:** a message "Puuttuu: {months}". `formatMonthRange()` starts with a capital, which would sit mid-sentence; the months alone read as the line under the title.

### 5. The titles change their text, not their keys

`attention_rent_title` and `attention_charges_missing` keep their keys, and only their values change, in all three languages.

- **Finnish:** "Vuokraa puuttuu" and "Vastikkeita ei ole lisätty".
- **Swedish and English:** written with the `translate` skill against the term bank. The issue's candidates, "Hyra saknas" / "Rent missing" and "Inga vederlag har lagts till" / "No charges added", are where that starts. The rent title became "Obetald hyra" / "Rent outstanding" (agreed with the user): "saknas" and "missing" are used in the same list for data not entered, so they could read as no rent being set, and the app already uses both chosen words for rent not paid.

The group row's text (`attention_group`) follows from the title.

## Risks / Trade-offs

- **[A document's card keeps offering a change.]** It compares with the latest period only, so after a treatment is set from before the first period, the card still shows *Muuta käsittely*. Left to an issue of its own, since what the card compares with is another capability's decision.
- **[An earlier period set by mistake can't be undone on its own.]** Undoing still removes only the latest period, and only the latest can be corrected. Mitigation: the form shows the whole history, and the treatment is rarely changed. Undoing back to that period, then setting the right treatment, still works. The mistake is visible in the change history.
- **[The extended first period's start changes a stored row.]** It moves `valid_from` back over months that had no treatment, and no month's treatment changes. The rule "never overwrite a period" is about a month's value, and that holds. The change history records it as a set.
- **[Figures change for months that were already reported.]** The ledger, the year summary and the accumulated capitalised sum change for the filled months. That is the purpose of the change: those months were left out of the form 7H figures until now.
- **[A title shared with other places.]** `attention_charges_missing` is used only by the attention list (checked in implementation). If another place used it, it would get its own key.

## Migration Plan

No migration and no data change. Rolling back the deploy leaves any filled periods as ordinary periods, which the earlier version reads as they are.

## Open Questions

None.
