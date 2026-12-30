## Context

`treatmentSuggestion()` (`features/charge-invoice-reading/treatment.ts`) is a pure function: the stored treatment of a reading and the flat's treatment periods with its first ownership month in, a status for the card and the month the treatment form opens on out. It compares with the latest period only. Since #356 the treatment form ("The financing charge treatment", `setFinancingTreatment`) accepts three kinds of date:

- before the first period's start: fills the months before it, nothing later changes
- from the latest period's start onwards: corrects the latest period or starts a new one
- anything between: refused with `treatment_date_between_changes`

The card links to the form with the document's treatment and the month (`formMonth`: the first of the start date's month, or the ownership's first month when later). So a document dated before the first period is set correctly, and the card then still sees the latest period differ (#358).

`view.server.ts` already passes every treatment period of the flat and `ownedFrom`, so no server code changes.

## Goals / Non-Goals

**Goals:**
- The card compares on the date the form would save, so it says "matches" once that date's treatment matches.
- The card offers a button only for a date the form accepts.
- The card shows the latest period too, when it compared with another one, so a later different treatment is never hidden.

**Non-Goals:**
- Changing the form's date rules, or letting the card change a period between the first and the latest.
- Comparing over the document's whole range of months: a reading gives a start date, not an end date.
- Anything about the charges' suggestion.

## Decisions

### 1. The compared day is the form's month, not the raw start date

The comparison is made on `formMonth(from, ownedFrom)`, the day the form would open with and save. Comparing on the raw `from` (say `2026-07-15`) could pick a different period from the one the save affects when a period starts mid-month, and ignores the ownership clamp. Without a start date there is no day, so the latest period is compared, as today: the form opens with an empty month and the user picks a date.

### 2. Status from where the day falls

With `P` the period in effect on the day (`periodOn()` in `recurring-amounts/periods.ts`), `first` and `latest` the flat's first and latest periods:

| Day | Treatment | Status | Button |
| --- | --- | --- | --- |
| no periods at all | any | `set` | *Aseta käsittely* |
| before `first.validFrom` (no `P`) | any | `set` | *Aseta käsittely* |
| in `P` | same as `P` | `same` | none |
| in `P = latest` | different | `change` | *Muuta käsittely* |
| in `P ≠ latest` | different | `between` | none |

A new status `between` keeps the card's decision in one place and the card's rendering a switch over statuses. A day before the first period gives `set`, not `change`, because nothing is in effect on it: the card says no treatment is set on that month, and saving fills it.

Treatment periods are contiguous (a new period ends the previous one the day before), so a day from `first.validFrom` onwards always falls in some period. The function still handles no match by treating it as "no period", so a gap could never crash the card.

Alternative considered: keep comparing with the latest period and only hide the button after a save. Rejected: the card would still say the treatment differs when it doesn't on the document's date.

### 3. What the suggestion carries

`TreatmentSuggestion` gets `compared` (the period compared, or undefined), keeps `latest`, and gets `comparedOn` (the day, or null without a start date) for the "no treatment on this month" and "differs on this month" texts. For `between`, the card names `first.validFrom` and `latest.validFrom`; the suggestion carries `first` start date as `historyFrom`. `month` stays as it is: set only for `set` and `change`, so the form is never opened with a day it refuses.

The card shows the compared period's line (the existing *Asunnolla: {treatment} {date} alkaen*), and when `compared` is not `latest`, a second line for the latest period. The texts are new messages, written with the translate skill.

### 4. No server change

`view.server.ts` already computes the suggestion on every view from the flat's current periods, so after a save the card is recomputed when the user returns to the details page. Nothing is stored.

## Risks / Trade-offs

- [A document's start date read wrong by the AI moves the comparison to another period] → The card shows the period it compared and its date, and the form still says to check the values against the document. The start date is already what fills the form's month.
- [Two lines about the flat's treatment are more to read on a phone] → The second line appears only when the compared period isn't the latest one, which is rare: a document dated before a later treatment change.
- [`between` gives no way forward from the card] → Decided by the user: the text names the dates the form accepts, and the charge amounts page's treatment form remains for undoing the latest period first.

## Migration Plan

No migration and no stored state: the card's status is computed on every view. Rolling back restores the previous comparison.

## Open Questions

None. The two questions in #358 were decided by the user on 2026-12-30: a match on an earlier period says it matches and also shows the later period; a date between periods is not offered and says why.
