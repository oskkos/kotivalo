## Why

A document's card compares the financing charge treatment it reads with the flat's latest treatment period only (#358). When the document's start date is earlier than that period, saving its treatment fills the earlier months correctly, but the card still offers *Muuta käsittely*, and saving again is refused with `treatment_date_between_changes`. The stored periods and the form 7H figures are right; only the card looks as if nothing had been done. Since #356 the form accepts a date before the first period, so this can now be reached.

## What Changes

- When the reading gives a start date, the card compares the document's treatment with the flat's treatment period in effect on the month the form would open with, not with the latest period. Without a start date it compares with the latest period, as now.
- The card shows the period it compared with, with its start date, or that the flat has no treatment set on that month. When that is not the latest period, it also shows the latest period with its start date.
- When the document's month is before the flat's first treatment period, the card offers *Aseta käsittely*: the form accepts that date and fills the months before the first period.
- When the month falls from the first period's start to before the latest period's start and the treatment there differs, the card offers no button. It says that the flat's treatment on that date differs from the document, and that the history can be changed only before its first date or from its latest date onwards, naming both dates. (Decided by the user on 2026-12-30.)
- When the treatment in effect on the document's month matches, the card says the flat's treatment matches the document, with no button, also when a later period has another treatment, which the card shows on its own line. (Decided by the user on 2026-12-30.)

No table changes, no new personal data, no change to what users agree to (`TERMS_VERSION` stays).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `charge-invoice-reading`: "The financing charge treatment from a document" compares with the period in effect on the document's month when the reading gives a start date, shows the latest period alongside, and adds the case of a date between two periods; "Setting the treatment a document suggests" gets a scenario for saving a date before the first period and returning to a card with nothing left to offer.

## Impact

- `src/features/charge-invoice-reading/treatment.ts`: `treatmentSuggestion()` and its `TreatmentSuggestion` (the compared period, a new status for a date between periods); `treatment.test.ts`.
- `src/features/charge-invoice-reading/ChargeInvoiceCard.tsx` (`TreatmentPart`) and its component test; new messages in `messages/fi.json`, `sv.json` and `en.json` through the translate skill.
- `e2e/charge-invoice-reading.spec.ts`: the renamed and new scenarios.
- The user guide page `dokumentit.mdx` in Finnish, Swedish and English (the cited requirements change), and `docs/agents/current-state.md`.
- UI: the part *Rahoitusvastikkeen käsittely* on a document's details page. The Design canvas has no board for this part.
- No server function, repository or migration changes: `view.server.ts` already passes all the flat's treatment periods and its first ownership month.
