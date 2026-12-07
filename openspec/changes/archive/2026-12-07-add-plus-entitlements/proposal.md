## Why

Kotivalo Plus is decided (#89): payments come before go-live, and the free tier gets its limits now, before the first real users, so nobody loses something they already had. Today every user can add up to 100 flats and store 500 MB or 1,000 files for free (`STORAGE_QUOTA` in `server/files/quota.ts`). This change adds what Plus gives and what the free tier allows (#184). Payments come in `add-plus-subscription` (#185); until then a user's Plus is set by hand.

## What Changes

- **Plus is held by a user.** A user has Plus or is on the free tier (Finnish UI _ilmaisversio_). Until #185 an operator sets Plus with one SQL statement (README). Deleting the account ends it.
- **Plus covers flats.** Plus covers every flat its holder owns with a share above 0 %. Everyone with access to a covered flat gets its Plus features: co-owners, and members with a 0 % share.
- **The free tier's flat limit: 1 flat.** Without Plus, a user can record data on one flat. Only some flats count toward the limit:
  - Counted: flats the user owns with a share above 0 % and hasn't archived.
  - Not counted: archived flats, 0 % access, and flats that someone's Plus covers.
  - At the limit, adding a flat and restoring an archived flat are refused (`free_flat_limit`).
  - The existing limit of 100 flats per user stays as it is.
- **Over the limit.** A user can get over the limit when their Plus ends, when a co-owner's Plus stops covering a flat, or when another owner gives them a share.
  - The flat the user added, restored or chose while within the limit stays active.
  - The other counted flats become **read-only** (_vain luku_) for that user.
  - When no flat is active yet (several were added under Plus), the user picks one. Until then, all their counted flats are read-only.
  - **The choice can't be switched.** It opens again only when the active flat stops counting: it is archived, the user's share ends, or Plus covers it.
- **What read-only means.** Read-only applies to recording the flat's tenancies and money:
  - Blocked: tenancies, rent, rent payments, one-off months, charges, usage charges, tenant fees, occupants, entries and receipts, documents and deposit returns. Adding, changing, undoing and deleting them are all refused (`flat_read_only`), and the recording actions are hidden.
  - Still works: seeing all the data, downloading receipts and documents, the form 7H figures and PDF, and the data export.
  - Also still allowed: editing the flat's details, archiving, deleting the flat for good, ownership changes and sharing.
  - Nothing is deleted.
  - Without Plus, an archived flat is read-only too. Otherwise archiving would get around the limit.
- **Storage quota by plan** (**BREAKING** for current users' quota):
  - 100 MB on the free tier and 5 GB with Plus, receipts and documents together.
  - The 1,000-file limit is removed.
  - A file on a flat that someone's Plus covers counts toward that Plus holder's quota, whoever uploads it. With two Plus holders, it counts toward both.
  - A file on any other flat counts toward its uploader.
  - Over the quota, for example after Plus ends, new files are refused and nothing is deleted.
  - The documents page no longer shows the storage use; the account page does.
- **Where the user sees it:**
  - **Flats list:** a _Vain luku_ chip on read-only cards and a _Plus_ chip on covered cards for users without Plus of their own. A card asks the user to choose the active flat when they have to.
  - **Details page:** a band on a read-only flat says why it is read-only and offers the choice when it is open.
  - **Bottom bar:** the new entry form offers only flats the user can record on.
  - **Account page:** a _Kotivalo Plus_ card shows the plan, what it includes, and the storage use. There is no buy button yet; #185 adds it.
- **Terms and privacy:**
  - The terms of use describe the free tier and its limits. `TERMS_VERSION` goes to 2, so every user accepts again. #185 raises it again with the terms of sale.
  - The privacy notice and the record of processing list the Plus status and the active flat choice.
- **CONCEPT.md**: Plus is no longer only a suggestion. The decisions from #89 replace the open question in §6, and the data model gets the new table and column.

## Capabilities

### New Capabilities

- `plus`: Kotivalo Plus and the free tier.
  - who holds Plus and which flats it covers
  - the free tier's flat limit
  - flats over the limit and choosing the active flat
  - what a read-only flat allows, and how the app shows it
  - the storage quota by plan
  - the Plus card on the account page

### Modified Capabilities

- `properties`:
  - changed: _Archiving a flat_. An archived flat stays readable, but without Plus it is read-only, and the scenario with an archived flat's own new entry form needs Plus.
  - changed: _Restoring an archived flat_. It is refused at the free tier's limit.
- `transactions`:
  - removed: _Storage quota for receipts_, replaced by `plus` _Storage quota by plan_
  - changed: _New entry from the bottom bar_. It offers only flats the user can record on, and explains when every flat they own is read-only.
- `documents`:
  - removed: _Storage quota for documents_, replaced by `plus` _Storage quota by plan_
  - changed: _The documents page_. It no longer shows the storage use, and _Lisää dokumentti_ needs a flat the user can record on.
- `account`: changed: _The account page_ shows the _Kotivalo Plus_ card.
- `privacy`:
  - changed: _The terms of use_ state the free tier's limits.
  - changed: _The privacy notice_ lists the Plus status and the active flat choice.

## Impact

- **Tables (one migration):**
  - new `plus_subscriptions` (user, source `manual`, granted at): one row per user with Plus, deleted with the account's anonymisation. #185 adds the Stripe columns.
  - altered `property_access`: `kept_active_at`, when the user added, restored or chose the flat within the free tier's limit. The migration sets it for every current owner row, so a user with one flat keeps it active.
- **Code:**
  - The rule as one SQL guard, `src/server/db/plan.ts` (`mayRecord`). It replaces the owner check (`isOwner`) in the repositories of transactions, documents, rent payments, deposits, tenancies, recurring amounts and usage charges.
  - A pure `planStanding()` in `features/plus/` for the pages. Both are tested against one shared table of cases.
  - A coverage-aware storage usage in `src/server/db/storage-usage.ts`, and limits by plan in `server/files/quota.ts`.
  - Each feature's `roleCheck` returns `flat_read_only`.
  - Views carry `canRecord` beside `role`, and pages show recording actions by it.
  - New: `features/plus/` (repository, server functions, the choice dialog, the account card), the test hook `POST /api/test/plus` (capture transport only, like the test inbox), and the e2e helper `setPlus`.
- **Tests:** existing e2e and Workers tests in which one user owns several flats and records on them get Plus through the new helpers. The guide's demo accounts get Plus too.
- **UI screens:**
  - Account: the canvas's full Account sketch (`Tili`) has the plum _Tilaus · Kotivalo Plus_ card, which the Plus card follows.
  - Flats list, flat details band, choice dialog and new flat notice: no canvas screen. They reuse the archived band, the chips and the existing dialogs.
- **Privacy:** new personal data (Plus status, active flat choice) updates the privacy notice (`PRIVACY_DATE`) and `docs/privacy/record-of-processing.md`. The terms change raises `TERMS_VERSION` to 2. No new subprocessor.
- **User guide:** a new page on Kotivalo Plus and the free tier in fi, sv and en. The documents page and account pages are updated. The terms bump needs a fresh `GUIDE_DEMO_TAG` for the capture.
