## Why

A co-owned flat is kept by several people, and none of them can see what the others recorded lately: an entry added, a rent payment deleted, the rent changed. They ask each other, or find out at tax time. #197 adds a record of who changed what in a flat over the last 90 days, shown on the flat details page. It also builds the activity record that the co-owner change notifications (#198) count and open.

## What Changes

- **The change record:** each change to a flat's data is recorded with the flat, the person who made it, the kind of change (its log event name, e.g. `transaction.created`), the id of what it changed and the time. No amounts, names or free text are stored. The list reads the current data when it is shown, so a later correction shows the corrected record, and a deleted record shows only the kind of change.
- **Only on flats Plus covers** (decided for #197): a change is recorded only when someone's Plus covers the flat at that moment (`covered()`, as for the reminders). A flat that Plus starts to cover has its history from that day on; nothing is collected where nobody can see it.
- **What counts as a change:** every change to the flat's shared data that the app now logs at `info`, about 50 kinds: entries, rent payments, deposit returns, documents, charges and their one-off months, financing charges and the treatment, tenancies with their rent, one-off rents, occupants and fees, usage charges, the flat's details, ownership, and members joining, leaving or being removed. A user's own choices (archiving, restoring, the active flat) and the flat's deletion are not changes of the flat. One helper logs the change and records it, and a test checks that every such log event goes through it or is listed as not recorded, with a reason.
- **Written right after the change** (decided for #197): the record is a separate write after the change succeeded, not part of its batch. A failed write is logged at `warn` and doesn't fail the save; a missing row is harmless next to a failed save.
- **_Viimeisimmät muutokset_ on the flat details page,** below *Dokumentit*: the five latest changes, each with what changed, who (*Sinä* for the viewer's own changes; everyone sees the same history, decided for #197) and when, linking to the changed record when it still exists, and *Näytä kaikki* opening a page with the whole 90 days (_Muutoshistoria_). Everyone with access to the flat sees it, members with a 0 % share included.
- **A flat Plus doesn't cover** shows a small card with the Plus mark in its place, saying that the change history comes with Kotivalo Plus when an owner of the flat has it (decided for #197).
- **Kept 90 days:** the daily cleanup deletes older rows. A deleted flat's rows go with it. A deleted account's changes stay and show *Poistettu käyttäjä*.
- **The Plus card** lists the change history among what Plus includes.
- **Privacy:** the notice and the record of processing name the change history (who changed what in a flat, seen by everyone with access to it, kept 90 days). The data export has the user's own changes. `PRIVACY_DATE` changes; `TERMS_VERSION` doesn't, as no new recipient or processor is added.
- **The log events page** of the developer reference also finds the events logged through the helper and the events chosen by a condition (`corrects ? 'tenancy.rent_corrected' : 'tenancy.rent_changed'`), which it misses today.

## Capabilities

### New Capabilities

- `change-history`: recording a flat's changes on covered flats, the _Viimeisimmät muutokset_ section, the _Muutoshistoria_ page, the card on flats Plus doesn't cover, and keeping the record 90 days.

### Modified Capabilities

- `plus`: _The Kotivalo Plus card on the account page_ lists the change history; _The Plus mark in the app_ marks the change history card of a flat Plus doesn't cover.
- `privacy`: _The privacy notice_ names the change history and how long it is kept.
- `data-export`: _What the data export contains_ adds the user's own changes.
- `account-deletion`: _The deleted account is anonymised_ keeps the deleted account's changes in other people's flats.

`properties` keeps _The flat details page_ unchanged: the new section is specified in `change-history`, as the *Käyttömaksut* section's details are in `usage-charges`.

## Impact

- **Tables:** a new table `property_changes` (id, property → `properties` cascade, actor → `user`, kind, subject id, created at), with an index on the flat and time. It goes into the flat deletion cascade test. One migration that only adds; the previous deploy keeps working.
- **Code:**
  - `features/change-history/`: the repository (record with the coverage guard, the latest rows with the subject's link, the 90 days, the user's own for the export, the cleanup delete), the helper `recordChange`, the kinds with their texts and link targets, the section, the page and its server functions.
  - Every feature whose server code logs a flat change: `transactions`, `rent-payments`, `deposits`, `documents`, `recurring-amounts`, `tenancies`, `usage-charges`, `properties`, `ownership`, `sharing`. Their deps get the change recorder, and each `log.info` of a change becomes `recordChange`.
  - `server/db/cleanup.ts`: a fifth delete, rows older than 90 days.
  - `features/properties/details.server.ts` and `FlatDetailsPage.tsx`: the section; a new route `properties/$propertyId/changes`.
  - `features/data-export/`, `features/plus/PlusCard.tsx`, `features/privacy/content/`.
  - `scripts/docs/logs.ts`: `recordChange` calls and conditional event names.
- **Queries:** one more write after each change; the details page reads the five latest changes in one more query.
- **UI:** the flat details page and a new change history page. The Design canvas has no screen for them; the section follows the details page's *Dokumentit* section and the page the documents page's list.
- **Docs:** CLAUDE.md, `docs/privacy/record-of-processing.md`, the user guide's flat details page.
