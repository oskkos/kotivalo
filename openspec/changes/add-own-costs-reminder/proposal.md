## Why

The year summary gives the figures of form 7H, but some deductions are not in Kotivalo and are easy to forget in the tax return (#254):

- **Costs that belong to a person, not to a flat,** such as a landlord association's membership fee. A flat's entry is split by ownership share, so part of the fee would go to a co-owner.
- **The purpose of a loan.** Banks report loan interest to the Tax Administration, so it is on the pre-filled return. If the loan of a let flat is marked there as a home loan, its interest isn't deducted. Loans themselves were postponed (#35), so a reminder is all Kotivalo says about them.
- **A loan's other costs,** such as the bank's service fees (*toimitusmaksu*). They aren't interest, and are reported separately.

A short note gives most of the benefit without new data to enter or store, and it is in time for the tax returns of 2026.

## What Changes

- **A card *Muista veroilmoituksessa* on the year summary page,** under the rental income after costs, with the three reminders. It says that these are not in the figures or the tax estimate unless the user has recorded them.
- It is shown for the own share of a finished year only: not for another owner, the whole flats, the current year or a year without flats.
- **The term bank:** a new term for an income-generation loan (*tulonhankkimislaina*), and a corrected definition of `interest`, which is deducted from capital income, not from rental income.
- **CONCEPT.md:** the loans' findings and the postponement (#35).

No figure changes, and the PDF stays as it is. No tables are added or altered. No new personal data is processed, so the privacy notice and `TERMS_VERSION` stay.

Screen touched: the year summary (*VerotAsunnot* on the Design canvas). The canvas has no sketch of this card; it uses the look of the page's other cards.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `year-summary`: a new requirement, the reminders for the tax return. The existing requirements stay as they are.

## Impact

- `src/features/year-summary/YearSummaryPage.tsx`, a new component beside it, and their tests; `e2e/year-summary.spec.ts`.
- `messages/*.json`, `i18n/terms.json`.
- The user guide's page `vuosiyhteenveto` in three languages, `docs/agents/current-state.md`, `CONCEPT.md`.
- No server code, dependency, migration, binding or secret.
